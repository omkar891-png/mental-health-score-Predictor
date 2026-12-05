# Student Mental Health Score Predictor

A full-stack machine learning application that estimates a student's mental health score (on a 3.6–9.4 scale) from daily study hours, sleep, physical activity, stress level, and social media usage patterns.

The project consists of:
1. A scikit-learn training notebook (`Notebook & Model/notebook.ipynb`) and serialized pipeline (`Mental_Health_Model.pkl`).
2. A FastAPI backend (`main.py`) with Pydantic input validation and CORS support.
3. A responsive HTML, CSS, and JavaScript web interface (`Frontend/`) served directly by FastAPI and tailored for both desktop and mobile screens.

---

## Repository Structure

```text
.
├── main.py                                           # FastAPI app (/predict, /health, static UI mount)
├── requirements.txt                                  # Pinned Python dependencies (Python 3.13 / scikit-learn 1.6.1)
├── .gitignore                                        # Excludes .venv/, __pycache__/, and local artifacts
├── Frontend/
│   ├── index.html                                    # Responsive single-page UI + mobile score dock
│   ├── styles.css                                    # Layout, custom range sliders, gauge, media queries
│   ├── app.js                                        # State management, live auto-predict, insights & history
│   └── assets/
│       └── hero-wellness.jpg                         # Editorial header illustration
├── Notebook & Model/
│   ├── notebook.ipynb                                # Data cleaning, EDA, preprocessing, model evaluation
│   └── Mental_Health_Model.pkl                       # Fitted ColumnTransformer + RandomForestRegressor pipeline
└── data set/
    └── Student Social Media And Mental Health Impact.csv
```

---

## Dataset & Preprocessing

The model is trained on `data set/Student Social Media And Mental Health Impact.csv`, which contains **5,000** student records across **13** columns (0 missing values, 2 duplicate rows removed, leaving **4,998** rows).

### Data Cleaning & Feature Engineering
- **Out-of-range values**: Negative values in `Physical_Activity_Hours` (raw minimum `-0.4`) were clipped at `0.0`.
- **Country grouping**: The dataset contains 111 distinct countries. Countries outside the top 10 (`Other`, `India`, `USA`, `Canada`, `Australia`, `UK`, `Germany`, `Mexico`, `Turkey`, `France`) are grouped into `Other` before encoding.
- **Train / test split**: 70% training / 30% testing (`test_size=0.30`, `random_state=42`).

### Dataset Numeric Ranges
| Feature | Min | Mean | Max |
| :--- | ---: | ---: | ---: |
| `Age` | 18 | 20.82 | 24 |
| `Avg_Daily_Usage_Hours` | 1.0 | 5.08 | 8.8 |
| `Daily_Unlocks` | 62 | 171.46 | 273 |
| `Study_Hours` | 0.3 | 3.01 | 8.3 |
| `Physical_Activity_Hours` | 0.0 | 1.75 | 4.1 |
| `Sleep_Hours_Per_Night` | 3.6 | 6.63 | 9.9 |
| `Mental_Health_Score` (target) | 3.6 | 6.23 | 9.4 |

### Preprocessing Pipeline (`ColumnTransformer`)
1. **Skewed numeric (`Study_Hours`)**: `FunctionTransformer(np.log1p)` followed by `StandardScaler()`.
2. **Standard numeric (`Age`, `Avg_Daily_Usage_Hours`, `Daily_Unlocks`, `Physical_Activity_Hours`, `Sleep_Hours_Per_Night`)**: `StandardScaler()`.
3. **Ordinal (`Stress_Level`)**: `OrdinalEncoder` ordered `['Low', 'Medium', 'High', 'Very High']`.
4. **Nominal (`Gender`, `Academic_Level`, `Most_Used_Platform`, `Purpose_Of_Use`, grouped country)**: `OneHotEncoder(handle_unknown='ignore')`.

---

## Model Evaluation

Three regression pipelines were evaluated on the 70/30 split:

| Model | Train R² | Test R² | Train MAE | Test MAE | Train MSE | Test MSE |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| Linear Regression | 0.7237 | 0.7398 | 0.5190 | 0.5362 | 0.4368 | 0.4570 |
| **Random Forest (deployed)** | **0.9808** | **0.8776** | **0.1265** | **0.3472** | **0.0303** | **0.2150** |
| Tuned Random Forest (`RandomizedSearchCV`) | 0.9547 | 0.8650 | 0.1990 | 0.3689 | 0.0716 | 0.2371 |

The default `RandomForestRegressor(random_state=42)` pipeline achieved the strongest test R² (`0.8776`) and lowest test MAE (`0.3472`), so it was exported to `Notebook & Model/Mental_Health_Model.pkl`.

> **Implementation note**: In `notebook.ipynb`, the grouped country feature was saved in the fitted `ColumnTransformer` under the column name `groped_country`. `main.py` accepts a standard `Country` field in the API payload, groups it against `top_countries`, and maps it to `groped_country` internally before calling `model.predict()`.

---

## Local Setup

### Prerequisites
- Python **3.13** (recommended to match the pickled `scikit-learn==1.6.1` artifact cleanly)
- `pip`

### 1. Clone the repository

```bash
git clone https://github.com/omkar891-png/mental-health-score-Predictor.git
cd mental-health-score-Predictor
```

### 2. Create a virtual environment and install dependencies

**Windows (PowerShell):**
```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

**macOS / Linux:**
```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

### 3. Run the application

```bash
uvicorn main:app --reload
```

- **Web UI**: `http://127.0.0.1:8000/`
- **Interactive API Docs (Swagger)**: `http://127.0.0.1:8000/docs`
- **Health Check**: `http://127.0.0.1:8000/health`

---

## API Reference

### `GET /health`
Returns server status:
```json
{
  "status": "ok"
}
```

### `POST /predict`
Accepts student profile and daily habit values, validates them with Pydantic (`UserData`), and returns the predicted score rounded to two decimal places.

#### Request Schema
| Field | Type | Validation / Allowed Values |
| :--- | :--- | :--- |
| `Age` | `int` | `10` to `100` |
| `Gender` | `string` | `Male`, `Female` |
| `Country` | `string` | Any country name (top 10 kept; others mapped to `Other`) |
| `Academic_Level` | `string` | `High School`, `Undergraduate`, `Graduate` |
| `Most_Used_Platform` | `string` | `Facebook`, `LinkedIn`, `Instagram`, `Snapchat`, `Twitter`, `YouTube`, `TikTok`, `LINE`, `KakaoTalk`, `VKontakte`, `WhatsApp`, `WeChat` |
| `Purpose_Of_Use` | `string` | `Networking`, `Education`, `Entertainment`, `News` |
| `Avg_Daily_Usage_Hours` | `float` | `0` to `24` |
| `Daily_Unlocks` | `int` | `0` to `1000` |
| `Study_Hours` | `float` | `0` to `24` |
| `Physical_Activity_Hours` | `float` | `0` to `24` |
| `Sleep_Hours_Per_Night` | `float` | `0` to `24` |
| `Stress_Level` | `string` | `Low`, `Medium`, `High`, `Very High` |

#### Example Request
```bash
curl -X POST "http://127.0.0.1:8000/predict" \
  -H "Content-Type: application/json" \
  -d '{
    "Age": 21,
    "Gender": "Male",
    "Country": "India",
    "Academic_Level": "Undergraduate",
    "Most_Used_Platform": "Instagram",
    "Purpose_Of_Use": "Entertainment",
    "Avg_Daily_Usage_Hours": 4.5,
    "Daily_Unlocks": 140,
    "Study_Hours": 3.5,
    "Physical_Activity_Hours": 1.5,
    "Sleep_Hours_Per_Night": 7.0,
    "Stress_Level": "Medium"
  }'
```

#### Example Response
```json
{
  "prediction": 6.02
}
```

---

## Frontend Overview

The web interface in `Frontend/` uses vanilla HTML, CSS, and JavaScript with no build step:

- **Sample scenarios**: One-click presets (*Balanced routine*, *Heavy social media*, *Exam week*) to test how different lifestyles change the score.
- **24-hour routine bar**: Visualizes how `Sleep_Hours_Per_Night`, `Study_Hours`, `Avg_Daily_Usage_Hours`, and `Physical_Activity_Hours` add up against a 24-hour day.
- **Auto-update toggle**: Debounced live predictions (`220ms`) as sliders or buttons change, or manual submission via **Predict Score**.
- **Score gauge & bands**: Animated semi-circle SVG gauge categorized into *Thriving* (`>= 7.5`), *Balanced* (`6.0–7.49`), *Moderate Strain* (`4.8–5.99`), and *High Strain* (`< 4.8`), along with contextual habit observations.
- **Session history**: Stores recent predictions in memory so you can click a previous run to restore its inputs and compare changes.
- **Mobile & desktop support**: Two-column layout with a sticky side panel on desktop, and a pinned bottom score dock on mobile (`<= 960px`) so the live score remains visible while scrolling through controls.

---

## Troubleshooting

- **`API Offline` badge in the UI**: Make sure `uvicorn main:app --reload` is running from the project root directory. If you open `Frontend/index.html` directly via `file://` or a separate dev server, `app.js` defaults to `http://127.0.0.1:8000` and CORS is enabled in `main.py`.
- **`scikit-learn` unpickling warnings or errors**: Ensure dependencies are installed from `requirements.txt` (`scikit-learn==1.6.1`, `numpy==2.3.5`, `pandas==2.3.3`, `joblib==1.5.2`) inside `.venv`.
