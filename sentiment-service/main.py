from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from transformers import pipeline
from functools import lru_cache
import os
from concurrent.futures import ThreadPoolExecutor, TimeoutError

app = FastAPI(title="Dab Automotive English BERT Sentiment Service")

MODEL_NAME = "distilbert-base-uncased-finetuned-sst-2-english"
INFERENCE_TIMEOUT_SECONDS = max(1, int(os.getenv("BERT_INFERENCE_TIMEOUT_MS", "5000")) / 1000)
ENABLED = os.getenv("BERT_ENABLED", "false").lower() == "true"

@lru_cache(maxsize=1)
def sentiment_pipeline():
    return pipeline("sentiment-analysis", model=MODEL_NAME)

class PredictRequest(BaseModel):
    text: str

    @property
    def cleaned(self) -> str:
        return self.text.strip()

@app.get("/health")
def health():
    return {"status": "ok", "model": MODEL_NAME, "model_loaded": sentiment_pipeline.cache_info().currsize > 0}

@app.post("/predict")
def predict_sentiment(payload: PredictRequest):
    if not ENABLED:
        raise HTTPException(status_code=503, detail="Sentiment analysis is disabled.")
    cleaned = payload.cleaned
    if not cleaned:
        raise HTTPException(status_code=400, detail="Text must not be empty.")
    if len(cleaned) > 512:
        raise HTTPException(status_code=422, detail="Text must not exceed 512 characters.")

    try:
        with ThreadPoolExecutor(max_workers=1) as executor:
            result = executor.submit(sentiment_pipeline(), cleaned[:512]).result(
                timeout=INFERENCE_TIMEOUT_SECONDS
            )[0]
    except TimeoutError as exc:
        raise HTTPException(status_code=504, detail="Sentiment inference timed out.") from exc
    label = result["label"].upper()
    score = round(float(result["score"]), 4)

    if score < 0.65:
        label = "NEUTRAL"

    return {
        "sentiment_label": label,
        "confidence_score": score,
        "model_version": MODEL_NAME
    }