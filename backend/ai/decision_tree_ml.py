"""Module IX: Decision Tree Learning (scikit-learn) for simulated assistance-task prioritization.

All training records are 100% synthetic educational data. Outputs prioritize
assistance tasks within the smart-home simulation and are NOT medical assessments.
"""

from __future__ import annotations

from typing import Any, Dict, List
import numpy as np
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix
from sklearn.model_selection import train_test_split
from sklearn.tree import DecisionTreeClassifier, export_text


FEATURE_NAMES = [
    "inactivity_minutes",
    "sensor_anomaly_score",
    "routine_missed",
    "bayesian_posterior",
    "nighttime",
    "caregiver_distance_m",
]

CLASS_LABELS = ["low", "medium", "high"]


class TaskPriorityModel:
    """Trains and serves a Decision Tree classifier on synthetic assistance scenarios."""

    def __init__(self, seed: int = 42, n_samples: int = 360) -> None:
        self.seed = seed
        self.n_samples = n_samples
        self.model = DecisionTreeClassifier(max_depth=4, min_samples_leaf=5, random_state=seed)
        self.metrics: Dict[str, Any] = {}
        self.tree_rules_text: str = ""
        self.feature_importances: List[Dict[str, Any]] = []
        self._train_on_synthetic_data()

    def _generate_synthetic_dataset(self) -> tuple[np.ndarray, np.ndarray]:
        rng = np.random.default_rng(self.seed)
        inactivity = rng.uniform(0, 120, self.n_samples)
        anomaly = rng.uniform(0, 1, self.n_samples)
        routine_missed = rng.integers(0, 2, self.n_samples)
        posterior = np.clip(0.55 * anomaly + 0.25 * routine_missed + rng.normal(0, 0.12, self.n_samples), 0, 1)
        nighttime = rng.integers(0, 2, self.n_samples)
        distance = rng.uniform(1.0, 16.0, self.n_samples)

        X = np.column_stack([inactivity, anomaly, routine_missed, posterior, nighttime, distance])

        # Synthetic prioritization score for educational simulation
        score = (
            0.022 * inactivity
            + 2.4 * anomaly
            + 1.15 * routine_missed
            + 2.1 * posterior
            + 0.45 * nighttime
            - 0.03 * distance
            + rng.normal(0, 0.28, self.n_samples)
        )
        y = np.where(score >= 3.35, 2, np.where(score >= 1.9, 1, 0))
        return X, y

    def _train_on_synthetic_data(self) -> None:
        X, y = self._generate_synthetic_dataset()
        X_train, X_test, y_train, y_test = train_test_split(
            X, y, test_size=0.25, random_state=self.seed, stratify=y
        )
        self.model.fit(X_train, y_train)
        y_pred = self.model.predict(X_test)

        acc = accuracy_score(y_test, y_pred)
        cm = confusion_matrix(y_test, y_pred).tolist()
        report = classification_report(
            y_test, y_pred, target_names=CLASS_LABELS, output_dict=True, zero_division=0
        )

        self.metrics = {
            "dataset_type": "Synthetic educational dataset (non-clinical)",
            "total_samples": int(self.n_samples),
            "train_samples": int(len(X_train)),
            "test_samples": int(len(X_test)),
            "accuracy": round(float(acc), 4),
            "accuracy_percent": round(float(acc) * 100.0, 2),
            "max_depth": int(self.model.get_depth()),
            "n_leaves": int(self.model.get_n_leaves()),
            "class_labels": CLASS_LABELS,
            "confusion_matrix": cm,
            "classification_report": {
                lbl: {
                    "precision": round(float(report[lbl]["precision"]), 3),
                    "recall": round(float(report[lbl]["recall"]), 3),
                    "f1_score": round(float(report[lbl]["f1-score"]), 3),
                    "support": int(report[lbl]["support"]),
                }
                for lbl in CLASS_LABELS
            },
        }
        self.feature_importances = sorted(
            [
                {"feature": name, "importance": round(float(imp), 4)}
                for name, imp in zip(FEATURE_NAMES, self.model.feature_importances_)
            ],
            key=lambda x: -x["importance"],
        )
        self.tree_rules_text = export_text(self.model, feature_names=FEATURE_NAMES, decimals=2)

    def predict(
        self,
        inactivity_minutes: float,
        sensor_anomaly_score: float,
        routine_missed: int,
        bayesian_posterior: float,
        nighttime: int,
        caregiver_distance_m: float,
    ) -> Dict[str, Any]:
        sample = np.array([[
            float(inactivity_minutes),
            float(sensor_anomaly_score),
            int(routine_missed),
            float(bayesian_posterior),
            int(nighttime),
            float(caregiver_distance_m),
        ]])
        pred_idx = int(self.model.predict(sample)[0])
        proba = self.model.predict_proba(sample)[0]
        label = CLASS_LABELS[pred_idx]
        numeric_priority = {0: 2, 1: 3, 2: 5}[pred_idx]

        # Extract decision path for explainability
        node_indicator = self.model.decision_path(sample)
        feature_arr = self.model.tree_.feature
        threshold_arr = self.model.tree_.threshold
        node_indices = node_indicator.indices[
            node_indicator.indptr[0]: node_indicator.indptr[1]
        ]
        decision_path_steps = []
        for nid in node_indices:
            feat_idx = feature_arr[nid]
            if feat_idx >= 0:
                fname = FEATURE_NAMES[feat_idx]
                thresh = threshold_arr[nid]
                val = sample[0, feat_idx]
                op = "<=" if val <= thresh else ">"
                decision_path_steps.append(f"{fname} ({val:.2f}) {op} {thresh:.2f}")

        return {
            "algorithm": "Decision Tree Classifier (scikit-learn)",
            "predicted_priority": label,
            "priority_score": numeric_priority,
            "class_probabilities": {
                lbl: round(float(p), 4) for lbl, p in zip(CLASS_LABELS, proba)
            },
            "decision_path": decision_path_steps,
            "disclaimer": (
                "Synthetic task-priority prediction for caregiver workflow ordering only. "
                "Not a medical or clinical assessment."
            ),
            "explanation": (
                f"Decision tree classified this simulated event as '{label.upper()}' priority "
                f"(confidence {max(proba) * 100:.1f}%) via path: {' -> '.join(decision_path_steps)}."
            ),
        }

    def get_summary(self) -> Dict[str, Any]:
        return {
            "algorithm": "Decision Tree Classifier (scikit-learn)",
            "metrics": self.metrics,
            "feature_importances": self.feature_importances,
            "tree_rules_text": self.tree_rules_text,
            "disclaimer": (
                "Trained exclusively on synthetic data for academic demonstration. "
                "Predictions are not medical assessments."
            ),
        }
