import os
import secrets
from functools import lru_cache
from threading import Lock
from uuid import UUID

from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel, Field, model_validator
from .matching import rank

app = FastAPI(title="ML Service")
model_lock = Lock()
MODEL = os.environ.get('MATCHING_MODEL', 'sentence-transformers/all-MiniLM-L6-v2')


class Job(BaseModel):
    id: UUID
    company: str = Field(min_length=1, max_length=200)
    title: str = Field(min_length=1, max_length=200)
    description: str = Field(min_length=20, max_length=20000)
    aptitudeWeight: float = Field(ge=0, le=1)
    codingWeight: float = Field(ge=0, le=1)

    @model_validator(mode='after')
    def positive_weights(self):
        if self.aptitudeWeight + self.codingWeight <= 0:
            raise ValueError('At least one performance weight must be positive')
        return self


class Performance(BaseModel):
    aptitude: float | None = Field(default=None, ge=0, le=100)
    coding: float | None = Field(default=None, ge=0, le=100)


class MatchRequest(BaseModel):
    resumeText: str = Field(min_length=20, max_length=100000)
    jobs: list[Job] = Field(max_length=5000)
    performance: Performance


@lru_cache(maxsize=1)
def encoder():
    from sentence_transformers import SentenceTransformer
    return SentenceTransformer(MODEL)


def chunks(text):
    words = text.split()
    return [' '.join(words[i:i+160]) for i in range(0, len(words), 120)]


def similarities(resume, descriptions):
    import numpy as np
    model = encoder()
    vector = model.encode(chunks(resume), normalize_embeddings=True).mean(axis=0)
    resume_vector = vector / max(float(np.linalg.norm(vector)), 1e-12)
    return [float(resume_vector @ job_vector(text)) for text in descriptions]


@lru_cache(maxsize=2048)
def job_vector(text):
    import numpy as np
    vector = encoder().encode(chunks(text), normalize_embeddings=True).mean(axis=0)
    return vector / max(float(np.linalg.norm(vector)), 1e-12)


@app.post('/internal/company-matches')
def matches(body: MatchRequest, x_ml_token: str = Header(default='')):
    token = os.environ.get('ML_SERVICE_TOKEN', '')
    if not token or not secrets.compare_digest(token, x_ml_token):
        raise HTTPException(401, 'Unauthorized')
    jobs = [job.model_dump(mode='json') for job in body.jobs]
    if not jobs:
        return {'matches': [], 'model': MODEL}
    if not model_lock.acquire(blocking=False):
        raise HTTPException(503, 'Matching is busy; retry shortly')
    try:
        scores = similarities(body.resumeText, [job['description'] for job in jobs])
        return {'matches': rank(body.resumeText, jobs, body.performance.model_dump(), scores), 'model': MODEL}
    except Exception:
        raise HTTPException(503, 'Matching model unavailable') from None
    finally:
        model_lock.release()


@app.get("/health")
def health():
    return {"status": "UP", "service": "ml-service"}
