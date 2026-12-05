from pathlib import Path
import joblib
import pandas as pd
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from typing import Literal


BASE_DIR = Path(__file__).resolve().parent
MODEL_PATH = BASE_DIR / "Notebook & Model" / "Mental_Health_Model.pkl"
FRONTEND_DIR = BASE_DIR / "Frontend"
model = joblib.load(MODEL_PATH)

app = FastAPI(title="Mental Health Score Predictor API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)
# a first pydantic model to validate the input data
class UserData(BaseModel):
    Age: int = Field(..., ge=10, le=100, description="Age must be between 10 and 100")
    Gender: Literal['Male','Female']
    Country: str 
    Academic_Level:Literal['Undergraduate', 'Graduate', 'High School']
    Most_Used_Platform: Literal['Facebook', 'LinkedIn', 'Instagram', 'Snapchat', 'Twitter','YouTube', 'TikTok', 'LINE', 'KakaoTalk', 'VKontakte', 'WhatsApp','WeChat']
    Purpose_Of_Use: Literal['Networking', 'Education', 'Entertainment', 'News']
    Avg_Daily_Usage_Hours: float = Field(..., ge=0, le=24, description="Average daily usage hours must be between 0 and 24")
    Daily_Unlocks: int = Field(..., ge=0, le=1000, description="Daily unlocks must be between 0 and 1000")
    Study_Hours: float = Field(..., ge=0, le=24, description="Study hours must be between 0 and 24")
    Physical_Activity_Hours: float = Field(..., ge=0, le=24, description="Physical activity hours must be between 0 and 24")
    Sleep_Hours_Per_Night: float = Field(..., ge=0, le=24, description="Sleep hours per night must be between 0 and 24")
    Stress_Level: Literal['Medium', 'Low', 'Very High', 'High']

top_countries = ['Other','India','USA','Canada','Australia','UK','Germany','Mexico','Turkey','France']

# describe what we send back to the user
class PredictionResponse(BaseModel):
    prediction: float = Field(..., description="Predicted mental health score")


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/predict", response_model=PredictionResponse)
def predict(data: UserData):
    group_country = data.Country if data.Country in top_countries else 'Other'
    input_row = pd.DataFrame([{
        'Age': data.Age,
        'Gender': data.Gender,
        'groped_country': group_country,
        'Academic_Level': data.Academic_Level,
        'Most_Used_Platform': data.Most_Used_Platform,
        'Purpose_Of_Use': data.Purpose_Of_Use,
        'Avg_Daily_Usage_Hours': data.Avg_Daily_Usage_Hours,
        'Daily_Unlocks': data.Daily_Unlocks,
        'Study_Hours': data.Study_Hours,
        'Physical_Activity_Hours': data.Physical_Activity_Hours,
        'Sleep_Hours_Per_Night': data.Sleep_Hours_Per_Night,
        'Stress_Level': data.Stress_Level

    }])
    prediction = model.predict(input_row)[0]
    return PredictionResponse(prediction=round(float(prediction), 2))


if FRONTEND_DIR.exists():
    app.mount("/", StaticFiles(directory=str(FRONTEND_DIR), html=True), name="frontend")



