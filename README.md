# Beyond Linearity: GAM Explorer

> An interactive web explainer tracing the full progression from simple linear regression to Generalized Additive Models, built as a senior capstone project in statistics.

**[View Live Site](https://lraciti1.github.io/Blood-Pressure-Predictor)**

## About

This project investigates how we move from simple models that struggle with nonlinear patterns to GAMs, which combine the flexibility of splines with the interpretability of linear regression.

All models are fitted on real data from the **National Health and Nutrition Examination Survey (NHANES)**, predicting systolic blood pressure from six predictors across 4,195 observations. The interactive site was built entirely in vanilla JavaScript and HTML/CSS, with the GAM smooth functions and CV MSE values ported directly from the original Python analysis.

## Features

* Model journey — step through all five model types (linear → polynomial → step functions → cubic splines → GAM), each with a live visualisation, pros/cons, and equation
* Blood pressure predictor — adjust your own health profile with sliders and see a GAM-based prediction with a partial effect breakdown
* Partial effects explorer — visualise each predictor's smooth GAM function with confidence bands, EDF, significance, and the knot-count CV MSE curve from the appendix
* Model comparison with an interactive polynomial CV MSE chart

## Built With:

* Python — data analysis, model fitting (pandas, numpy, statsmodels, scikit-learn, pygam)
* Data — CDC/NCHS National Health and Nutrition Examination Survey
* Vanilla JavaScript — all canvas rendering, GAM smooth functions, interactive controls
* HTML/CSS — no frameworks, fully responsive

## Reference

Raciti, L. (2026). *Beyond Linearity: The Rise of Generalized Additive Models.* Senior Capstone, Statistics. Advisor: Dr. Kristin Kuter.

James, G., Witten, D., Hastie, T., Tibshirani, R., & Taylor, J. (2023). *An Introduction to Statistical Learning with Applications in Python.* Springer.

## License

For academic and portfolio use. Data sourced from NHANES is publicly available via the CDC.
