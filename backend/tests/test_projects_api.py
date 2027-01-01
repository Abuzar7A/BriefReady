
"""Comprehensive tests for Module 1: Project creation, input validation, and CRUD."""

from uuid import uuid4

from fastapi.testclient import TestClient


def _sample_payload(**overrides: object) -> dict[str, object]:
    data: dict[str, object] = {
        "title": "ClinicFlow Appointment & Intake Portal",
        "client_name": "Northstar Medical Group",
        "raw_idea": (
            "We need a patient-facing appointment booking and digital intake portal "
            "that reduces front-desk phone load and integrates with calendar slots."
        ),
        "problem_statement": "Patients spend 15 minutes on hold and repeat paperwork in the waiting room.",
        "target_users": "Outpatient clinic patients, reception staff, and clinic managers.",
        "objectives": [
            "Enable self-service booking",
            "Digitize pre-visit intake forms",
            "Automate SMS reminders",
        ],
        "constraints": [
            "Mobile-friendly web access",
            "HIPAA-conscious audit trail",
        ],
        "budget_min": 15000,
        "budget_max": 35000,
        "currency": "USD",
        "target_timeline_weeks": 12,
        "category_hint": "small_business",
        "status": "intake_complete",
    }
    data.update(overrides)
    return data


def test_create_project_and_deterministic_completeness(client: TestClient) -> None:
    """Creating a complete project persists all fields and computes 100% completeness."""
    response = client.post("/api/v1/projects", json=_sample_payload())

    assert response.status_code == 201
    data = response.json()
    assert data["title"] == "ClinicFlow Appointment & Intake Portal"
    assert data["client_name"] == "Northstar Medical Group"
    assert data["objectives"] == [
        "Enable self-service booking",
        "Digitize pre-visit intake forms",
        "Automate SMS reminders",
    ]
    assert data["constraints"] == [
        "Mobile-friendly web access",
        "HIPAA-conscious audit trail",
    ]
    assert data["budget_min"] == 15000
    assert data["budget_max"] == 35000
    assert data["currency"] == "USD"
    assert data["target_timeline_weeks"] == 12
    assert data["category_hint"] == "small_business"
    assert data["status"] == "intake_complete"
    assert data["current_stage"] == "intake"
    assert data["intake_completeness"] == 100

    fetched = client.get(f"/api/v1/projects/{data['id']}")
    assert fetched.status_code == 200
    assert fetched.json()["id"] == data["id"]


def test_create_minimal_draft_project_normalizes_whitespace(client: TestClient) -> None:
    """Minimal draft creation trims whitespace, deduplicates lists, and calculates partial score."""
    response = client.post(
        "/api/v1/projects",
        json={
            "title": "  Campus Study Buddy  ",
            "client_name": "   ",
            "raw_idea": "  Build a web app where university students match into study groups by course.  ",
            "objectives": [" Match students ", "Match students", ""],
        },
    )

    assert response.status_code == 201
    data = response.json()
    assert data["title"] == "Campus Study Buddy"
    assert data["client_name"] is None
    assert data["objectives"] == ["Match students"]
    assert data["status"] == "draft"
    assert data["intake_completeness"] == 43


def test_create_project_rejects_invalid_budget_range_and_short_inputs(
    client: TestClient,
) -> None:
    """Validation rejects inverted budget ranges and overly short required inputs."""
    bad_budget = client.post(
        "/api/v1/projects",
        json=_sample_payload(budget_min=50000, budget_max=20000),
    )
    assert bad_budget.status_code == 422
    assert bad_budget.json()["error"]["code"] == "VALIDATION_ERROR"

    short_idea = client.post(
        "/api/v1/projects",
        json={"title": "Ab", "raw_idea": "Too short"},
    )
    assert short_idea.status_code == 422


def test_list_search_and_filter_projects(client: TestClient) -> None:
    """Listing supports search across title/client/idea and filtering by status."""
    client.post(
        "/api/v1/projects",
        json=_sample_payload(title="Alpha Logistics Tracker", status="draft"),
    )
    client.post(
        "/api/v1/projects",
        json=_sample_payload(
            title="Beta Edu LMS",
            client_name="State University",
            status="intake_complete",
        ),
    )

    all_res = client.get("/api/v1/projects")
    assert all_res.status_code == 200
    assert all_res.json()["total"] == 2

    search_res = client.get("/api/v1/projects", params={"search": "University"})
    assert search_res.status_code == 200
    assert search_res.json()["total"] == 1
    assert search_res.json()["items"][0]["title"] == "Beta Edu LMS"

    status_res = client.get("/api/v1/projects", params={"status": "draft"})
    assert status_res.status_code == 200
    assert status_res.json()["total"] == 1
    assert status_res.json()["items"][0]["title"] == "Alpha Logistics Tracker"


def test_partial_update_and_cross_field_budget_validation(client: TestClient) -> None:
    """PATCH updates fields persistently and validates merged budget_min <= budget_max."""
    created = client.post("/api/v1/projects", json=_sample_payload()).json()
    project_id = created["id"]

    invalid_patch = client.patch(
        f"/api/v1/projects/{project_id}",
        json={"budget_min": 40000},
    )
    assert invalid_patch.status_code == 422
    assert invalid_patch.json()["error"]["code"] == "DOMAIN_VALIDATION_ERROR"

    valid_patch = client.patch(
        f"/api/v1/projects/{project_id}",
        json={
            "title": "ClinicFlow Portal v2",
            "budget_max": 45000,
            "status": "intake_complete",
        },
    )
    assert valid_patch.status_code == 200
    updated = valid_patch.json()
    assert updated["title"] == "ClinicFlow Portal v2"
    assert updated["budget_max"] == 45000


def test_update_rejects_null_for_required_fields(client: TestClient) -> None:
    """PATCH must not allow required database fields to be set to null."""
    created = client.post("/api/v1/projects", json=_sample_payload())
    assert created.status_code == 201

    project_id = created.json()["id"]
    original_title = created.json()["title"]
    original_raw_idea = created.json()["raw_idea"]

    for payload in ({"title": None}, {"raw_idea": None}):
        response = client.patch(
            f"/api/v1/projects/{project_id}",
            json=payload,
        )

        assert response.status_code == 422
        assert response.json()["error"]["code"] == "VALIDATION_ERROR"

    # Confirm failed requests did not damage the stored project.
    fetched = client.get(f"/api/v1/projects/{project_id}")
    assert fetched.status_code == 200
    assert fetched.json()["title"] == original_title
    assert fetched.json()["raw_idea"] == original_raw_idea


def test_empty_patch_keeps_project_unchanged(client: TestClient) -> None:
    """An empty PATCH should return the existing project without changing its data."""
    created = client.post("/api/v1/projects", json=_sample_payload())
    assert created.status_code == 201

    project_id = created.json()["id"]

    response = client.patch(
        f"/api/v1/projects/{project_id}",
        json={},
    )

    assert response.status_code == 200
    assert response.json()["id"] == project_id
    assert response.json()["title"] == created.json()["title"]
    assert response.json()["raw_idea"] == created.json()["raw_idea"]


def test_delete_project_and_not_found_handling(client: TestClient) -> None:
    """Deleting a project removes it from DB and subsequent GET returns 404."""
    created = client.post("/api/v1/projects", json=_sample_payload()).json()
    project_id = created["id"]

    delete_res = client.delete(f"/api/v1/projects/{project_id}")
    assert delete_res.status_code == 204

    after_delete = client.get(f"/api/v1/projects/{project_id}")
    assert after_delete.status_code == 404
    assert after_delete.json()["error"]["code"] == "PROJECT_NOT_FOUND"

    missing_res = client.get(f"/api/v1/projects/{uuid4()}")
    assert missing_res.status_code == 404


def test_invalid_project_id_returns_validation_error(client: TestClient) -> None:
    """Malformed UUID path parameters should return a structured validation response."""
    response = client.get("/api/v1/projects/not-a-valid-uuid")

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"
