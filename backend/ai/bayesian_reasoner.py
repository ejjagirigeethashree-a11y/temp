"""Module VIII: Bayesian Reasoning for handling uncertainty in simulated sensor events."""

from __future__ import annotations

from typing import Any, Dict, List


# Prior probability of an unusual simulated assistance event needing attention
PRIOR_UNUSUAL_EVENT = 0.12

# Conditional likelihoods P(evidence = True | UnusualEvent) and P(evidence = True | NormalActivity)
SENSOR_CPT: Dict[str, Dict[str, Any]] = {
    "motion_absent_long": {
        "label": "Extended Motion Absence",
        "p_given_true": 0.82,
        "p_given_false": 0.14,
        "description": "No motion sensor triggers for an extended period during active hours.",
    },
    "chair_occupied_long": {
        "label": "Prolonged Chair Pressure",
        "p_given_true": 0.68,
        "p_given_false": 0.22,
        "description": "Seating pressure pad remains continuously active past routine duration.",
    },
    "routine_missed": {
        "label": "Missed Scheduled Routine",
        "p_given_true": 0.76,
        "p_given_false": 0.10,
        "description": "Resident did not interact with sensors corresponding to a scheduled routine.",
    },
    "nighttime_hallway_motion": {
        "label": "Nighttime Corridor Motion",
        "p_given_true": 0.64,
        "p_given_false": 0.18,
        "description": "Hallway motion detected during quiet overnight hours.",
    },
    "kitchen_temp_elevated": {
        "label": "Elevated Kitchen Thermal Reading",
        "p_given_true": 0.79,
        "p_given_false": 0.08,
        "description": "Thermal sensor near stove remains elevated without nearby motion.",
    },
    "bathroom_duration_long": {
        "label": "Extended Bathroom Visit",
        "p_given_true": 0.84,
        "p_given_false": 0.09,
        "description": "Bathroom door stays closed longer than the resident's simulated baseline.",
    },
    "sensor_noise_flag": {
        "label": "Low-Confidence / Noisy Sensor",
        "p_given_true": 0.25,
        "p_given_false": 0.45,
        "description": "Evidence of transient sensor drift or low battery, reducing event likelihood.",
    },
}


def compute_bayesian_posterior(evidence: Dict[str, bool]) -> Dict[str, Any]:
    """Compute exact posterior P(UnusualEvent | evidence) using Naive Bayes update."""
    p_h = PRIOR_UNUSUAL_EVENT
    p_not_h = 1.0 - p_h

    joint_true = p_h
    joint_false = p_not_h
    evidence_breakdown: List[Dict[str, Any]] = []
    ignored_keys: List[str] = []

    for key, observed in evidence.items():
        if key not in SENSOR_CPT:
            ignored_keys.append(key)
            continue
        cpt = SENSOR_CPT[key]
        obs_bool = bool(observed)
        like_true = cpt["p_given_true"] if obs_bool else (1.0 - cpt["p_given_true"])
        like_false = cpt["p_given_false"] if obs_bool else (1.0 - cpt["p_given_false"])
        joint_true *= like_true
        joint_false *= like_false
        evidence_breakdown.append({
            "feature": key,
            "label": cpt["label"],
            "observed": obs_bool,
            "likelihood_if_unusual": round(like_true, 4),
            "likelihood_if_normal": round(like_false, 4),
            "likelihood_ratio": round(like_true / max(like_false, 1e-9), 3),
        })

    denom = joint_true + joint_false
    posterior = joint_true / denom if denom > 0 else PRIOR_UNUSUAL_EVENT

    if posterior >= 0.70:
        uncertainty_band = "high_confidence_unusual"
        recommendation = "Recommend proactive caregiver check-in and log simulated event."
    elif posterior >= 0.35:
        uncertainty_band = "moderate_uncertainty"
        recommendation = "Corroborate with additional sensors and send a gentle reminder prompt."
    else:
        uncertainty_band = "low_likelihood"
        recommendation = "Continue routine non-intrusive monitoring; no immediate task needed."

    return {
        "algorithm": "Bayesian Posterior Inference",
        "prior_probability": round(PRIOR_UNUSUAL_EVENT, 4),
        "posterior_probability": round(posterior, 4),
        "posterior_percent": round(posterior * 100.0, 2),
        "uncertainty_band": uncertainty_band,
        "recommendation": recommendation,
        "evidence_used": evidence_breakdown,
        "ignored_evidence_keys": ignored_keys,
        "formula": "P(H|E) = [P(H) * Π P(e_i|H)] / [P(H) * Π P(e_i|H) + P(~H) * Π P(e_i|~H)]",
        "disclaimer": "Probabilities represent simulated sensor uncertainty, not medical risk scores.",
        "explanation": (
            f"Starting from prior P(UnusualEvent)={PRIOR_UNUSUAL_EVENT:.2f}, incorporating "
            f"{len(evidence_breakdown)} sensor observation(s) yields posterior "
            f"P(UnusualEvent|E)={posterior:.4f} ({posterior * 100:.1f}%)."
        ),
    }


def list_cpt() -> Dict[str, Any]:
    return {
        "prior_unusual_event": PRIOR_UNUSUAL_EVENT,
        "features": SENSOR_CPT,
    }
