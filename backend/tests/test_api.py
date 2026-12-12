"""Comprehensive API and parser integration tests for the Fireflies clone backend."""

from __future__ import annotations

import json
import os
import tempfile
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.database import Base, get_db
from app.main import app
from app.services.seed_data import seed_database_if_empty


def _make_test_client():
    fd, db_path = tempfile.mkstemp(suffix=".db")
    os.close(fd)
    test_url = f"sqlite:///{db_path}"
    engine = create_engine(test_url, connect_args={"check_same_thread": False})
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    db = TestingSessionLocal()
    seed_database_if_empty(db)
    db.close()

    def override_get_db():
        session = TestingSessionLocal()
        try:
            yield session
        finally:
            session.close()

    app.dependency_overrides[get_db] = override_get_db
    client = TestClient(app)
    return client, engine, db_path


def test_full_meeting_workflow():
    client, engine, db_path = _make_test_client()
    try:
        # 1. Health & Auth Guard Enforcement
        health = client.get("/api/health")
        assert health.status_code == 200
        assert health.json()["status"] == "ok"

        # Unauthenticated request to protected route must return 401
        unauth = client.get("/api/meetings")
        assert unauth.status_code == 401

        # Wrong password rejected
        bad_login = client.post(
            "/api/auth/login",
            json={"email": "alex@arcfront.dev", "password": "wrong-password"},
        )
        assert bad_login.status_code == 401

        # Register new user and verify session cookie works
        reg_res = client.post(
            "/api/auth/register",
            json={"name": "Test Reviewer", "email": "reviewer@arcfront.dev", "password": "password123"},
        )
        assert reg_res.status_code == 201
        assert reg_res.json()["user"]["email"] == "reviewer@arcfront.dev"

        me_res = client.get("/api/auth/me")
        assert me_res.status_code == 200
        assert me_res.json()["email"] == "reviewer@arcfront.dev"
        assert me_res.json()["onboarding_completed"] is False

        # Complete onboarding (role, tools, language — no subscription step)
        onb_res = client.post(
            "/api/auth/onboarding",
            json={
                "role": "Engineering Manager",
                "tools_used": ["Slack", "GitHub", "Zoom"],
                "auto_join_rule": "Only meetings that I own",
                "meeting_language": "English (US)",
            },
        )
        assert onb_res.status_code == 200
        assert onb_res.json()["user"]["onboarding_completed"] is True
        assert onb_res.json()["user"]["role"] == "Engineering Manager"

        # Logout and test Demo/SSO login endpoint
        client.post("/api/auth/logout")
        assert client.get("/api/meetings").status_code == 401

        sso_res = client.post(
            "/api/auth/oauth-demo",
            json={"provider": "sso", "email": "sso.user@arcfront.dev", "name": "SSO User"},
        )
        assert sso_res.status_code == 200
        assert sso_res.json()["user"]["email"] == "sso.user@arcfront.dev"

        # Logout clears cookie and blocks access again
        client.post("/api/auth/logout")
        assert client.get("/api/meetings").status_code == 401

        # Login with seeded demo user
        login_res = client.post(
            "/api/auth/login",
            json={"email": "alex@arcfront.dev", "password": "fireflies123"},
        )
        assert login_res.status_code == 200
        assert login_res.json()["user"]["name"] == "Alex Rivera"

        # Playlists CRUD & Preferences check
        pl_res = client.get("/api/playlists")
        assert pl_res.status_code == 200
        assert len(pl_res.json()) >= 2

        llm_res = client.get("/api/llm/status")
        assert llm_res.status_code == 200
        provider_ids = {p["id"] for p in llm_res.json()["providers"]}
        assert {"gemini", "groq", "openrouter", "openai", "local"} <= provider_ids

        pref_res = client.patch(
            "/api/auth/preferences",
            json={"custom_vocabulary": ["Fireflies", "AskFred", "FastAPI"]},
        )
        assert pref_res.status_code == 200
        assert "FastAPI" in pref_res.json()["custom_vocabulary"]

        res = client.get("/api/meetings")
        assert res.status_code == 200
        meetings = res.json()
        assert len(meetings) == 6

        # 2. Filter by tag and search
        sec_res = client.get("/api/meetings", params={"tag": "Security"})
        assert sec_res.status_code == 200
        assert len(sec_res.json()) == 1
        assert "SOC2" in sec_res.json()[0]["title"]

        # 3. Global search across transcript
        search_res = client.get("/api/meetings/search", params={"q": "640 milliseconds"})
        assert search_res.status_code == 200
        hits = search_res.json()
        assert len(hits) >= 1
        assert "transcript" in hits[0]["matched_in"]

        # 4. Create meeting from pasted transcript
        create_res = client.post(
            "/api/meetings",
            json={
                "title": "Sprint 14 Planning",
                "platform": "zoom",
                "participants": ["Alice", "Bob"],
                "tags": ["Engineering", "Planning"],
                "raw_transcript": (
                    "[00:00] Alice: Let's review Sprint 14 velocity and API performance.\n"
                    "[00:15] Bob: I will optimize the SQLite indexes by Thursday.\n"
                    "[00:32] Alice: Great, we also need to ship dark mode polish before Friday."
                ),
            },
        )
        assert create_res.status_code == 201
        created = create_res.json()
        meeting_id = created["id"]
        assert created["title"] == "Sprint 14 Planning"
        assert len(created["transcript_segments"]) == 3
        assert created["summary"]["overview"]
        assert len(created["action_items"]) >= 1

        # 5. Edit metadata & speaker rename
        patch_res = client.patch(
            f"/api/meetings/{meeting_id}",
            json={"title": "Sprint 14 Architecture & Planning", "tags": ["Engineering"]},
        )
        assert patch_res.status_code == 200
        assert patch_res.json()["title"] == "Sprint 14 Architecture & Planning"

        rename_res = client.post(
            f"/api/meetings/{meeting_id}/speakers/rename",
            json={"old_name": "Bob", "new_name": "Bob Smith"},
        )
        assert rename_res.status_code == 200
        assert rename_res.json()["renamed_segments"] == 1

        # 6. Action item CRUD
        ai_res = client.post(
            f"/api/meetings/{meeting_id}/action-items",
            json={"text": "Benchmark search endpoint", "assignee": "Alice", "priority": "high"},
        )
        assert ai_res.status_code == 201
        item_id = ai_res.json()["id"]

        toggle_res = client.patch(f"/api/action-items/{item_id}", json={"is_completed": True})
        assert toggle_res.status_code == 200
        assert toggle_res.json()["is_completed"] is True

        del_ai_res = client.delete(f"/api/action-items/{item_id}")
        assert del_ai_res.status_code == 204

        # 7. Segment highlight, soundbite & comment CRUD
        seg_id = created["transcript_segments"][0]["id"]
        seg_patch = client.patch(
            f"/api/segments/{seg_id}",
            json={"is_highlighted": True, "is_soundbite": True, "soundbite_title": "Velocity Check"},
        )
        assert seg_patch.status_code == 200
        assert seg_patch.json()["is_soundbite"] is True

        comment_res = client.post(
            f"/api/segments/{seg_id}/comments",
            json={"author_name": "Alex Rivera", "content": "Important baseline metric."},
        )
        assert comment_res.status_code == 201
        comment_id = comment_res.json()["id"]

        del_comment = client.delete(f"/api/comments/{comment_id}")
        assert del_comment.status_code == 204

        # 8. AskFred Q&A
        ask_res = client.post(
            f"/api/meetings/{meeting_id}/ask",
            json={"question": "What did Bob say about indexes?"},
        )
        assert ask_res.status_code == 200
        assert len(ask_res.json()["citations"]) >= 1

        # 9. Export Markdown & TXT
        md_res = client.get(f"/api/meetings/{meeting_id}/export", params={"format": "md"})
        assert md_res.status_code == 200
        assert "# Sprint 14 Architecture & Planning" in md_res.text

        txt_res = client.get(f"/api/meetings/{meeting_id}/export", params={"format": "txt"})
        assert txt_res.status_code == 200
        assert "TRANSCRIPT:" in txt_res.text

        # 10. Upload .vtt and .json files
        vtt_payload = (
            "WEBVTT\n\n"
            "00:00:01.000 --> 00:00:06.000\n"
            "<v Clara>Welcome to the VTT sync meeting.</v>\n\n"
            "00:00:06.500 --> 00:00:12.000\n"
            "David: We will finalize deployment tomorrow.\n"
        )
        vtt_res = client.post(
            "/api/meetings/upload",
            data={"title": "VTT Upload Test", "platform": "upload", "tags": "Product"},
            files={"file": ("sample.vtt", vtt_payload.encode("utf-8"), "text/vtt")},
        )
        assert vtt_res.status_code == 201
        assert len(vtt_res.json()["transcript_segments"]) == 2

        json_payload = json.dumps(
            {
                "segments": [
                    {"speaker": "Eva", "start_time": 0, "end_time": 8, "text": "JSON transcript works cleanly."},
                    {"speaker": "Liam", "start_time": 9, "end_time": 16, "text": "Let's deploy the release."},
                ]
            }
        )
        json_res = client.post(
            "/api/meetings/upload",
            data={"title": "JSON Upload Test", "platform": "upload"},
            files={"file": ("sample.json", json_payload.encode("utf-8"), "application/json")},
        )
        assert json_res.status_code == 201
        assert len(json_res.json()["transcript_segments"]) == 2

        # 10b. Channels, Topic Trackers, AI Skills, Analytics, Global Tasks & Global AskFred
        ch_res = client.get("/api/channels")
        assert ch_res.status_code == 200
        assert len(ch_res.json()) >= 4

        new_ch = client.post("/api/channels", json={"name": "Design Reviews", "is_private": False})
        assert new_ch.status_code == 201

        tr_res = client.get("/api/topic-trackers")
        assert tr_res.status_code == 200
        assert len(tr_res.json()) >= 4

        skills_res = client.get("/api/skills")
        assert skills_res.status_code == 200
        skills = skills_res.json()
        assert len(skills) >= 5

        run_skill = client.post(f"/api/meetings/{meeting_id}/skills/{skills[0]['id']}/run")
        assert run_skill.status_code == 200
        assert run_skill.json()["skill_name"] == skills[0]["name"]

        fr_res = client.post(
            f"/api/meetings/{meeting_id}/find-replace",
            json={"find_text": "Sprint 14", "replace_text": "Sprint 15"},
        )
        assert fr_res.status_code == 200
        assert fr_res.json()["replaced_segments"] >= 1

        tasks_res = client.get("/api/tasks")
        assert tasks_res.status_code == 200
        assert len(tasks_res.json()) >= 1

        analytics_res = client.get("/api/analytics")
        assert analytics_res.status_code == 200
        assert analytics_res.json()["total_conversations"] >= 6

        global_ask = client.post("/api/ask", json={"question": "What are my open action items?"})
        assert global_ask.status_code == 200
        assert "action items" in global_ask.json()["answer"].lower()

        # 11. Delete meeting
        del_res = client.delete(f"/api/meetings/{meeting_id}")
        assert del_res.status_code == 204
        assert client.get(f"/api/meetings/{meeting_id}").status_code == 404
    finally:
        app.dependency_overrides.clear()
        engine.dispose()
        if os.path.exists(db_path):
            os.remove(db_path)
