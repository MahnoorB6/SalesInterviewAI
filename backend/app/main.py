from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.config import settings

from app.api.candidates import router as candidates_router
from app.api.interviews import router as interviews_router
from app.api.evaluations import router as evaluations_router
from app.api.dashboard import router as dashboard_router
from app.api.auth import router as auth_router
from app.api.google import router as google_router
from app.auth import get_current_user

from app.services.scheduler import start_scheduler


app = FastAPI(
    title="SalesInterviewAI",
    description="AI Sales Interview Platform with Alena",
    version="1.0.0",
)


# ============================================================
# ============================================================
# CORS
# ============================================================

app.add_middleware(
    CORSMiddleware,
   allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ============================================================
# ROUTERS
# ============================================================

# Repeat the router-level guards here as a second line of defense. This makes
# the authentication boundary explicit at application assembly time too.
protected_api = [Depends(get_current_user)]
app.include_router(candidates_router, dependencies=protected_api)
app.include_router(interviews_router, dependencies=protected_api)
app.include_router(evaluations_router, dependencies=protected_api)
app.include_router(dashboard_router, dependencies=protected_api)
# Authentication and Google OAuth endpoints are intentionally public entry
# points; they validate credentials, OAuth state, and recruiter allowlisting.
app.include_router(auth_router)
app.include_router(google_router)


# ============================================================
# SCHEDULER STARTUP
# ============================================================

@app.on_event("startup")
async def startup_event():

    print("=" * 70)
    print("SalesInterviewAI Backend Starting")
    print("=" * 70)

    start_scheduler()

    print("[STARTUP] Interview scheduler started.")
    print("[STARTUP] Alena automation is ready.")


# ============================================================
# ROOT
# ============================================================

@app.get("/")
def root():

    return {
        "message": "SalesInterviewAI backend is running",
        "interviewer": "Alena",
    }


# ============================================================
# HEALTH CHECK
# ============================================================

@app.get("/health")
def health():

    return {
        "status": "healthy",
        "service": "SalesInterviewAI",
        "interviewer": "Alena",
    }
