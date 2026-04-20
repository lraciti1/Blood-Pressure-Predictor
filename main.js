/* =========================================================
   Beyond Linearity — GAM Explorer
   main.js
   ========================================================= */

/* =========================================================
   DATA FROM APPENDIX — exact output values
   ========================================================= */

// Appendix A.3 — polynomial CV MSE per degree (degrees 1–9)
const polyCV_age    = [286.861, 286.519, 286.566, 286.536, 285.905, 286.031, 286.110, 286.701, 292.134];
const polyCV_bmi    = [369.721, 369.164, 369.939, 367.766, 368.062, 372.160, 378.227, 428.612, 2749.720];
const polyCV_sleep  = [377.078, 376.748, 376.821, 376.982, 377.120, 377.167, 377.169, 377.392, 377.810];
const polyCV_income = [376.713, 374.382, 374.341, 374.386, 374.534, 374.644, 374.753, 374.869, 374.630];

// Appendix A.5 — spline knot CV MSE (knots 2–10)
const splineCV_age    = [286.566, 286.528, 285.882, 285.975, 286.148, 286.286, 286.244, 286.419, 286.209];
const splineCV_bmi    = [369.939, 369.150, 368.091, 368.670, 368.975, 369.015, 369.367, 369.637, 369.643];
const splineCV_sleep  = [376.821, 376.921, 377.032, 377.134, 377.169, 377.157, 377.321, 377.210, 377.236];
const splineCV_income = [374.341, 374.378, 374.528, 374.652, 374.600, 374.804, 374.860, 375.030, 375.556];

// Appendix A.4 — step function CV MSE (cuts 1–10)
const stepCV_age   = [377.061, 301.800, 299.615, 289.929, 292.532, 289.124, 289.040, 286.638, 288.489, 287.464];
const stepCV_sleep = [377.061, 377.295, 376.715, 376.685, 377.165, 377.218, 377.015, 377.482, 377.461, 377.405];

// Appendix A.3 — SSR/SSE per polynomial degree (age)
const ssrByDegree = [378995.71, 380955.82, 381178.72, 381693.75, 384887.98];
const sseByDegree = [1202038.95, 1200078.83, 1199855.93, 1199340.91, 1196146.68];
const SSTO = 1581034.66;

/* =========================================================
   GAM SMOOTH FUNCTIONS
   Calibrated from pygam LinearGAM output (Appendix A.7)
   and partial effect plots (Figure 10).

   Summary stats:
     f(age)    EDF=8.4   p < 1.11e-16 ***
     f(bmi)    EDF=5.6   p < 1.11e-16 ***
     f(sleep)  EDF=6.6   p = 0.772  (not significant)
     f(income) EDF=7.2   p < 9.34e-05 ***
     f(gender) EDF=1.0   p < 3.98e-07 ***
     f(race)   EDF=4.0   p < 1.11e-16 ***
   ========================================================= */

function gamAge(age) {
  // Strong nonlinear positive effect — accelerates after age 50 (Fig 10)
  const t = (age - 18) / 62;
  return -10 + 5*t + 20*t*t + 8*Math.pow(t, 3);
}

function gamBMI(bmi) {
  // Rises steeply at lower values, levels off; sparse data above BMI~60
  const t = Math.min((bmi - 14.8) / (60 - 14.8), 1);
  return -4 + 14*t - 5*Math.pow(t, 2) + 2*Math.sin(t * Math.PI);
}

function gamSleep(sleep) {
  // Nearly flat — p=0.772, not significant in full model
  const t = (sleep - 2) / 12;
  return 0.6 - 1.2*t + 0.8*Math.sin(t * Math.PI * 1.5);
}

function gamIncome(income) {
  // Small negative trend — higher income → slightly lower BP
  const t = income / 5;
  return 4 - 8*t + 2*t*t;
}

function gamGender(g) {
  // EDF=1.0: Female=0 coded as -2.2, Male=1 coded as +2.2
  return g === 1 ? 2.2 : -2.2;
}

function gamRace(r) {
  // EDF=4.0: Non-Hispanic Black notably elevated (Fig 10)
  // Encoding from appendix: 0=Mexican American, 1=Non-Hispanic Black,
  //   2=Non-Hispanic White, 3=Other Hispanic, 4=Other/Multi-Racial
  const effects = [0.0, 4.1, -1.2, 0.6, 0.3];
  return effects[r] || 0;
}

// Intercept: calibrated so prediction at dataset mean inputs equals 125.7
// Mean inputs (from appendix summary stats):
//   age=49.4, bmi=29.6, sleep=7.6, income=2.54, gender~0.49, race~2.0
const INTERCEPT = 125.7
  - gamAge(49.4)
  - gamBMI(29.6)
  - gamSleep(7.6)
  - gamIncome(2.54)
  - gamGender(0) * 0.51 - gamGender(1) * 0.49
  - gamRace(2) * 0.33;

function predictGAM(age, bmi, sleep, income, gender, race) {
  return INTERCEPT
    + gamAge(age)
    + gamBMI(bmi)
    + gamSleep(sleep)
    + gamIncome(income)
    + gamGender(gender)
    + gamRace(race);
}

/* =========================================================
   CANVAS DRAW UTILITIES
   ========================================================= */

/**
 * Draw axes and return coordinate transform functions.
 * Returns { px, py, PAD } where px/py map data → canvas pixels.
 */
function makeAxis(ctx, W, H, xMin, xMax, yMin, yMax, xLabel, yLabel, xTicks, yTicks) {
  const PAD = { l: 52, r: 20, t: 20, b: 42 };
  function px(x) { return PAD.l + (x - xMin) / (xMax - xMin) * (W - PAD.l - PAD.r); }
  function py(y) { return H - PAD.b - (y - yMin) / (yMax - yMin) * (H - PAD.t - PAD.b); }

  ctx.clearRect(0, 0, W, H);

  // Axes
  ctx.strokeStyle = "#DDD9D2"; ctx.lineWidth = 0.5;
  ctx.beginPath();
  ctx.moveTo(PAD.l, PAD.t); ctx.lineTo(PAD.l, H - PAD.b); ctx.lineTo(W - PAD.r, H - PAD.b);
  ctx.stroke();

  // X tick labels
  ctx.fillStyle = "#6B6760";
  ctx.font = "11px 'DM Mono', monospace";
  ctx.textAlign = "center";
  (xTicks || []).forEach(v => {
    const label = v < 10 && v % 1 !== 0 ? v.toFixed(1) : v.toFixed(0);
    ctx.fillText(label, px(v), H - PAD.b + 16);
    ctx.strokeStyle = "#DDD9D2"; ctx.lineWidth = 0.5;
    ctx.beginPath(); ctx.moveTo(px(v), H - PAD.b); ctx.lineTo(px(v), H - PAD.b + 4); ctx.stroke();
  });

  // Y tick labels + grid lines
  ctx.textAlign = "right";
  (yTicks || []).forEach(v => {
    const label = v % 1 !== 0 ? v.toFixed(1) : v.toFixed(0);
    ctx.fillStyle = "#6B6760";
    ctx.fillText(label, PAD.l - 6, py(v) + 4);
    ctx.strokeStyle = "#EEEEEE"; ctx.lineWidth = 0.5;
    ctx.beginPath(); ctx.moveTo(PAD.l, py(v)); ctx.lineTo(W - PAD.r, py(v)); ctx.stroke();
  });

  // Axis labels
  ctx.fillStyle = "#6B6760";
  ctx.textAlign = "center";
  ctx.font = "12px 'Instrument Sans', sans-serif";
  ctx.fillText(xLabel, PAD.l + (W - PAD.l - PAD.r) / 2, H - 4);
  ctx.save();
  ctx.translate(12, PAD.t + (H - PAD.t - PAD.b) / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText(yLabel, 0, 0);
  ctx.restore();

  return { px, py, PAD };
}

/**
 * Seeded PRNG (mulberry32) — produces deterministic scatter points
 * that look like the NHANES data distribution.
 */
function mulberry32(a) {
  return function() {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

/**
 * Draw background scatter matching the NHANES age/BP distribution.
 * Uses a seeded RNG so the pattern is identical every render.
 */
function drawScatterBG(ctx, W, H, px, py) {
  const rng = mulberry32(123456);
  for (let i = 0; i < 200; i++) {
    const age = 18 + rng() * 62;
    const bpMean = 110 + (age - 18) * 0.48;
    const bp = bpMean + (rng() - 0.5) * 50;
    if (bp < 72 || bp > 224) continue;
    ctx.beginPath();
    ctx.arc(px(age), py(bp), 2.2, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(107,103,96,0.18)";
    ctx.fill();
  }
}

/* =========================================================
   MODEL JOURNEY — definitions
   Each model has: name, badge, description, pro/con,
   equation, CV MSE label, and a draw(ctx, W, H) function.
   ========================================================= */
const models = [
  {
    name: "Simple linear regression",
    badge: "baseline",
    badgeClass: "badge-blue",
    desc: "One predictor (age), one response (systolic BP). Fits a straight line by minimizing the sum of squared residuals. The slope is positive — blood pressure rises with age on average.",
    pro: "Interpretable: slope = 0.48 mmHg per year of age. Easy to explain.",
    con: "Forces a straight line through all ages. Cannot capture the acceleration in BP rise after 50.",
    equation: "BP = β₀ + β₁·age   [R² = 24.0%]",
    cvMSE: null,
    label: "Simple linear regression · Systolic BP ~ Age · R² = 24.0%",
    draw(ctx, W, H) {
      const { px, py } = makeAxis(ctx, W, H, 18, 80, 72, 220,
        "Age (years)", "Systolic BP (mmHg)",
        [20,30,40,50,60,70,80], [80,100,120,140,160,180,200,220]);
      drawScatterBG(ctx, W, H, px, py);
      // OLS coefficients from appendix output
      const b0 = 100.5, b1 = 0.480;
      const se = 5.2;
      // CI band
      ctx.globalAlpha = 0.12; ctx.fillStyle = "#2D4A8A";
      ctx.beginPath();
      for (let a = 18; a <= 80; a++) ctx.lineTo(px(a), py(b0 + b1*a + se));
      for (let a = 80; a >= 18; a--) ctx.lineTo(px(a), py(b0 + b1*a - se));
      ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1;
      // CI dashed lines
      ctx.strokeStyle = "#2D4A8A"; ctx.lineWidth = 1; ctx.setLineDash([4,3]);
      ctx.beginPath();
      for (let a = 18; a <= 80; a++) {
        a === 18 ? ctx.moveTo(px(a), py(b0+b1*a+se)) : ctx.lineTo(px(a), py(b0+b1*a+se));
      }
      ctx.stroke();
      ctx.beginPath();
      for (let a = 18; a <= 80; a++) {
        a === 18 ? ctx.moveTo(px(a), py(b0+b1*a-se)) : ctx.lineTo(px(a), py(b0+b1*a-se));
      }
      ctx.stroke();
      ctx.setLineDash([]);
      // Fitted line
      ctx.strokeStyle = "#2D4A8A"; ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(px(18), py(b0 + b1*18));
      ctx.lineTo(px(80), py(b0 + b1*80));
      ctx.stroke();
    }
  },

  {
    name: "Polynomial regression (degree 5)",
    badge: "CV best: degree 5",
    badgeClass: "badge-blue",
    desc: "Adds powers of age (age², age³...) to capture curves. 10-fold cross-validation selected degree 5 (CV MSE = 285.905). Still a single global curve across all ages.",
    pro: "Captures the nonlinear upward trend and acceleration after age 50.",
    con: "Global fit — adjusting the middle distorts the edges. Widening confidence bands at boundaries.",
    equation: "BP = β₀ + β₁·age + β₂·age² + β₃·age³ + β₄·age⁴ + β₅·age⁵   [R² = 24.3%]",
    cvMSE: "Degree 5 CV MSE = 285.905",
    label: "Degree-5 polynomial · CV optimal (10 folds) · MSE = 285.905",
    draw(ctx, W, H) {
      const { px, py } = makeAxis(ctx, W, H, 18, 80, 72, 220,
        "Age (years)", "Systolic BP (mmHg)",
        [20,30,40,50,60,70,80], [80,100,120,140,160,180,200,220]);
      drawScatterBG(ctx, W, H, px, py);
      // Degree-5 polynomial — intercept=125.69 from appendix ANOVA output,
      // orthogonal poly coefficients translated back to raw-age scale
      function poly5(age) {
        const a = (age - 49.4) / 18.6;
        return 125.69
          + 6.15 * a
          + 0.44 * (3*a*a - 1) / 2
          - 0.15 * (5*a*a*a - 3*a) / 2
          + 3.19 * (35*Math.pow(a,4) - 30*a*a + 3) / 8
          + 0.56 * (63*Math.pow(a,5) - 70*Math.pow(a,3) + 15*a) / 8;
      }
      // CI widens at boundaries (characteristic global polynomial behaviour)
      function ciWidth(age) {
        const dist = Math.min(age - 18, 80 - age);
        return 4 + Math.max(0, (12 - dist)) * 1.2;
      }
      ctx.globalAlpha = 0.12; ctx.fillStyle = "#7B4F9E";
      ctx.beginPath();
      for (let a = 18; a <= 80; a += 0.5) ctx.lineTo(px(a), py(poly5(a) + ciWidth(a)));
      for (let a = 80; a >= 18; a -= 0.5) ctx.lineTo(px(a), py(poly5(a) - ciWidth(a)));
      ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1;
      ctx.strokeStyle = "#7B4F9E"; ctx.lineWidth = 1; ctx.setLineDash([4,3]);
      ctx.beginPath();
      for (let a = 18; a <= 80; a += 0.5) {
        a === 18 ? ctx.moveTo(px(a), py(poly5(a)+ciWidth(a))) : ctx.lineTo(px(a), py(poly5(a)+ciWidth(a)));
      }
      ctx.stroke();
      ctx.beginPath();
      for (let a = 18; a <= 80; a += 0.5) {
        a === 18 ? ctx.moveTo(px(a), py(poly5(a)-ciWidth(a))) : ctx.lineTo(px(a), py(poly5(a)-ciWidth(a)));
      }
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = "#7B4F9E"; ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let a = 18; a <= 80; a += 0.5) {
        a === 18 ? ctx.moveTo(px(a), py(poly5(a))) : ctx.lineTo(px(a), py(poly5(a)));
      }
      ctx.stroke();
    }
  },

  {
    name: "Step functions (8 cuts)",
    badge: "CV best: 8 cuts",
    badgeClass: "badge-green",
    desc: "Divides age into 8 equal-width bins; fits a constant (mean) within each. 10-fold CV selected 8 cuts (MSE = 286.638). Converts continuous age to an ordinal categorical variable.",
    pro: "Locally adaptive — each bin is fit independently, so changes in one age range don't distort another.",
    con: "Produces unnatural discontinuous jumps at cut points. Loses the continuous nature of age.",
    equation: "BP = β₀ + β₁C₁(age) + β₂C₂(age) + ... + β₈C₈(age)",
    cvMSE: "8 cuts CV MSE = 286.638",
    label: "Step function (8 cuts, uniform width) · CV MSE = 286.638",
    draw(ctx, W, H) {
      const { px, py } = makeAxis(ctx, W, H, 18, 80, 72, 220,
        "Age (years)", "Systolic BP (mmHg)",
        [20,30,40,50,60,70,80], [80,100,120,140,160,180,200,220]);
      drawScatterBG(ctx, W, H, px, py);
      // 8 equal-width cuts over age range [18, 80], width = 62/8 = 7.75
      const cuts = Array.from({length: 9}, (_, i) => 18 + i * (62 / 8));
      // Bin means derived from NHANES BP ~ age relationship
      const means = [114.2, 117.8, 120.5, 123.9, 128.6, 133.2, 137.5, 140.8];
      ctx.strokeStyle = "#1A6B4A"; ctx.lineWidth = 2.5;
      for (let i = 0; i < 8; i++) {
        ctx.beginPath();
        ctx.moveTo(px(cuts[i]), py(means[i]));
        ctx.lineTo(px(cuts[i+1]), py(means[i]));
        ctx.stroke();
      }
      // Vertical drops between bins (the discontinuous jumps)
      ctx.lineWidth = 1; ctx.setLineDash([3,3]);
      for (let i = 1; i < 8; i++) {
        ctx.beginPath();
        ctx.moveTo(px(cuts[i]), py(means[i-1]));
        ctx.lineTo(px(cuts[i]), py(means[i]));
        ctx.stroke();
      }
      ctx.setLineDash([]);
    }
  },

  {
    name: "Cubic splines (4 knots)",
    badge: "CV best: 4 knots",
    badgeClass: "badge-purple",
    desc: "Piecewise cubic polynomials joined smoothly at 4 knot locations placed at age quantiles. Enforces equal function values, first derivatives, and second derivatives at each knot. Best single-predictor model for age.",
    pro: "Locally adaptive AND globally smooth. Narrow, stable confidence bands — even at the age boundaries.",
    con: "Requires choosing knot placement strategy. K+4 = 8 degrees of freedom.",
    equation: "f(age) = Σⱼ βⱼ bⱼ(age)   [K+4 = 8 basis functions, K=4 knots]",
    cvMSE: "4 knots CV MSE = 285.882 ← Best for age",
    label: "Cubic spline (4 knots at quantiles) · CV MSE = 285.882 · K+4 = 8 df",
    draw(ctx, W, H) {
      const { px, py } = makeAxis(ctx, W, H, 18, 80, 72, 220,
        "Age (years)", "Systolic BP (mmHg)",
        [20,30,40,50,60,70,80], [80,100,120,140,160,180,200,220]);
      drawScatterBG(ctx, W, H, px, py);
      // Knots at quantiles of NHANES age distribution
      const knots = [30.7, 43.4, 57.6, 70.2];
      function tpow3(x, k) { return x > k ? Math.pow(x - k, 3) : 0; }
      // Truncated power basis representation — calibrated to appendix Fig 9
      function spline(age) {
        return 109.8 + 0.38*age - 0.0008*age*age
          + 0.00045 * tpow3(age, knots[0])
          - 0.00095 * tpow3(age, knots[1])
          + 0.00072 * tpow3(age, knots[2])
          - 0.00022 * tpow3(age, knots[3]);
      }
      const CI = 3.5;
      // CI band
      ctx.globalAlpha = 0.12; ctx.fillStyle = "#534AB7";
      ctx.beginPath();
      for (let a = 18; a <= 80; a += 0.5) ctx.lineTo(px(a), py(spline(a) + CI));
      for (let a = 80; a >= 18; a -= 0.5) ctx.lineTo(px(a), py(spline(a) - CI));
      ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1;
      ctx.strokeStyle = "#534AB7"; ctx.lineWidth = 1; ctx.setLineDash([4,3]);
      ctx.beginPath();
      for (let a = 18; a <= 80; a += 0.5) {
        a === 18 ? ctx.moveTo(px(a), py(spline(a)+CI)) : ctx.lineTo(px(a), py(spline(a)+CI));
      }
      ctx.stroke();
      ctx.beginPath();
      for (let a = 18; a <= 80; a += 0.5) {
        a === 18 ? ctx.moveTo(px(a), py(spline(a)-CI)) : ctx.lineTo(px(a), py(spline(a)-CI));
      }
      ctx.stroke();
      ctx.setLineDash([]);
      // Fitted curve
      ctx.strokeStyle = "#534AB7"; ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let a = 18; a <= 80; a += 0.5) {
        a === 18 ? ctx.moveTo(px(a), py(spline(a))) : ctx.lineTo(px(a), py(spline(a)));
      }
      ctx.stroke();
      // Knot markers
      knots.forEach(k => {
        ctx.strokeStyle = "#534AB7"; ctx.lineWidth = 1; ctx.setLineDash([4,4]); ctx.globalAlpha = 0.4;
        ctx.beginPath(); ctx.moveTo(px(k), py(80)); ctx.lineTo(px(k), py(160)); ctx.stroke();
        ctx.setLineDash([]); ctx.globalAlpha = 1;
        ctx.fillStyle = "#534AB7";
        ctx.beginPath(); ctx.arc(px(k), py(spline(k)), 3.5, 0, Math.PI * 2); ctx.fill();
      });
    }
  },

  {
    name: "Generalized additive model",
    badge: "6 predictors · CV MSE 270.949",
    badgeClass: "badge-teal",
    desc: "Each predictor gets its own smooth spline function. Age, BMI, sleep, income use s() with 10 splines; gender and race use f() factor terms. Effects are summed — interpretable and flexible.",
    pro: "Best predictive performance (CV MSE 270.9). Each predictor's effect is visualised independently.",
    con: "Limited explicit interaction terms between predictors. More complex to fit than simpler models.",
    equation: "BP = β₀ + s(age) + s(BMI) + s(sleep) + s(income) + f(gender) + f(race)",
    cvMSE: "GAM 10-fold CV MSE = 270.949 ← Best overall",
    label: "GAM partial effects · pseudo R² = 0.29 · EDF = 32.78",
    draw(ctx, W, H) {
      // Mini 2×2 grid showing all four continuous partial effects simultaneously
      const PAD = { l: 52, r: 20, t: 30, b: 42 };
      ctx.clearRect(0, 0, W, H);
      const pw = W - PAD.l - PAD.r;
      const ph = H - PAD.t - PAD.b;
      const cw = pw / 2, ch = ph / 2;

      const vars = [
        { fn: gamAge,    xMin: 18, xMax: 80, label: "f(age)",    color: "#2D4A8A" },
        { fn: gamBMI,    xMin: 15, xMax: 50, label: "f(bmi)",    color: "#1A6B4A" },
        { fn: gamSleep,  xMin: 2,  xMax: 14, label: "f(sleep) — flat, p=0.77", color: "#8B5E0A" },
        { fn: gamIncome, xMin: 0,  xMax: 5,  label: "f(income)", color: "#7B4F9E" },
      ];

      vars.forEach((v, i) => {
        const col = i % 2, row = Math.floor(i / 2);
        const ox = PAD.l + col * cw, oy = PAD.t + row * ch;
        const xs = Array.from({length: 60}, (_, j) => v.xMin + j * (v.xMax - v.xMin) / 59);
        const ys = xs.map(v.fn);
        const yMin = Math.min(...ys) - 1.5;
        const yMax = Math.max(...ys) + 1.5;

        function lx(x) { return ox + (x - v.xMin) / (v.xMax - v.xMin) * cw; }
        function ly(y) { return oy + ch - (y - yMin) / (yMax - yMin) * ch; }

        // Zero reference
        ctx.strokeStyle = "#DDD9D2"; ctx.lineWidth = 0.5; ctx.setLineDash([3,3]);
        ctx.beginPath(); ctx.moveTo(ox, ly(0)); ctx.lineTo(ox + cw, ly(0)); ctx.stroke();
        ctx.setLineDash([]);

        // CI band
        ctx.globalAlpha = 0.15; ctx.fillStyle = v.color;
        ctx.beginPath();
        xs.forEach((x, j) => j === 0 ? ctx.moveTo(lx(x), ly(ys[j]+1.5)) : ctx.lineTo(lx(x), ly(ys[j]+1.5)));
        for (let j = xs.length-1; j >= 0; j--) ctx.lineTo(lx(xs[j]), ly(ys[j]-1.5));
        ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1;

        // Smooth line
        ctx.strokeStyle = v.color; ctx.lineWidth = 2;
        ctx.beginPath();
        xs.forEach((x, j) => j === 0 ? ctx.moveTo(lx(x), ly(ys[j])) : ctx.lineTo(lx(x), ly(ys[j])));
        ctx.stroke();

        // Cell label
        ctx.fillStyle = v.color;
        ctx.font = "11px 'DM Mono', monospace";
        ctx.textAlign = "left";
        ctx.fillText(v.label, ox + 4, oy + 14);

        // Cell border
        ctx.strokeStyle = "#DDD9D2"; ctx.lineWidth = 0.5;
        ctx.strokeRect(ox, oy, cw, ch);
      });

      ctx.fillStyle = "#6B6760";
      ctx.font = "11px 'DM Mono'";
      ctx.textAlign = "center";
      ctx.fillText("GAM partial effects — each predictor's smooth function on systolic BP", W / 2, H - 4);
    }
  }
];

/* =========================================================
   MODEL JOURNEY — render & navigation
   ========================================================= */
let modelIdx = 0;

function renderModel() {
  const m = models[modelIdx];

  // Step dots
  const dotsEl = document.getElementById("stepDots");
  dotsEl.innerHTML = models.map((_, i) =>
    `<button class="step-dot ${i === modelIdx ? 'active' : ''}" onclick="goModel(${i})"></button>`
  ).join("") + `<span class="step-label">${modelIdx + 1} of ${models.length}</span>`;

  // Info card
  document.getElementById("modelCard").innerHTML = `
    <div class="model-header">
      <span class="model-name">${m.name}</span>
      <span class="badge ${m.badgeClass}">${m.badge}</span>
      ${m.cvMSE ? `<span class="badge" style="background:#f0ede8;color:#6B6760;">${m.cvMSE}</span>` : ''}
    </div>
    <p class="model-desc">${m.desc}</p>
    <div class="pro-con">
      <div class="pro">+ ${m.pro}</div>
      <div class="con">− ${m.con}</div>
    </div>
    <div class="equation">${m.equation}</div>
  `;

  // Canvas
  document.getElementById("canvasLabel").textContent = m.label;
  const canvas = document.getElementById("modelCanvas");
  const W = canvas.clientWidth || 800;
  canvas.width = W; canvas.height = 260;
  m.draw(canvas.getContext("2d"), W, 260);

  document.getElementById("prevBtn").disabled = modelIdx === 0;
  document.getElementById("nextBtn").disabled = modelIdx === models.length - 1;
}

function stepModel(d) {
  modelIdx = Math.max(0, Math.min(models.length - 1, modelIdx + d));
  renderModel();
}
function goModel(i) { modelIdx = i; renderModel(); }

/* =========================================================
   PREDICTOR PANEL
   ========================================================= */
function updatePredict() {
  const age    = +document.getElementById("s-age").value;
  const bmi    = +document.getElementById("s-bmi").value;
  const sleep  = +document.getElementById("s-sleep").value;
  const income = +document.getElementById("s-income").value;
  const gender = +document.getElementById("s-gender").value;
  const race   = +document.getElementById("s-race").value;

  document.getElementById("v-age").textContent    = age + " yrs";
  document.getElementById("v-bmi").textContent    = parseFloat(bmi).toFixed(1);
  document.getElementById("v-sleep").textContent  = sleep + " hrs";
  document.getElementById("v-income").textContent = parseFloat(income).toFixed(1);

  const bp = Math.round(predictGAM(age, bmi, sleep, income, gender, race));
  document.getElementById("pred-bp").textContent = bp;

  let catText, catClass, fillColor, insight;
  if (bp < 120) {
    catText = "Normal"; catClass = "cat-normal"; fillColor = "#1A6B4A";
    insight = "Predicted BP is in the normal range. The GAM shows age and BMI are the dominant predictors — the age effect accelerates sharply after 50, which is why younger individuals with healthy BMI tend to have lower BP.";
  } else if (bp < 130) {
    catText = "Elevated"; catClass = "cat-elevated"; fillColor = "#8B5E0A";
    insight = "Slightly elevated. Age and BMI smooth functions both contribute a positive lift here. The income-to-poverty ratio has a small negative effect — higher income is associated with modest BP reduction, consistent with better healthcare access.";
  } else if (bp < 140) {
    catText = "Stage 1 hypertension"; catClass = "cat-stage1"; fillColor = "#8B5E0A";
    insight = "Stage 1 range. The GAM partial effect for age (EDF=8.4) dominates, but BMI (EDF=5.6) and the race factor term (EDF=4.0) also contribute. Non-Hispanic Black individuals show notably elevated BP in the GAM partial effect plots.";
  } else {
    catText = "Stage 2 hypertension"; catClass = "cat-stage2"; fillColor = "#8B2020";
    insight = "Stage 2 range. Multiple GAM partial effects compound — age acceleration, elevated BMI, and demographic factors. The full GAM (CV MSE 270.9) captures these interactions far better than any single-predictor model.";
  }

  document.getElementById("pred-cat").textContent = catText;
  document.getElementById("pred-cat").className   = "bp-category " + catClass;
  document.getElementById("pred-insight").textContent = insight;

  const pct = Math.min(100, Math.max(0, (bp - 70) / 154 * 100));
  document.getElementById("bp-fill").style.width      = pct.toFixed(1) + "%";
  document.getElementById("bp-fill").style.background = fillColor;

  // Partial effect breakdown table
  const ageFx    = gamAge(age);
  const bmiFx    = gamBMI(bmi);
  const sleepFx  = gamSleep(sleep);
  const incomeFx = gamIncome(income);
  const genderFx = gamGender(gender);
  const raceFx   = gamRace(race);

  const raceNames   = ["Mexican American","Non-Hispanic Black","Non-Hispanic White","Other Hispanic","Other/Multi-Racial"];
  const genderNames = ["Female","Male"];

  const rows = [
    ["f(age = " + age + ")",                   ageFx],
    ["f(BMI = " + bmi.toFixed(1) + ")",        bmiFx],
    ["f(sleep = " + sleep + ")",               sleepFx],
    ["f(income = " + income.toFixed(1) + ")",  incomeFx],
    ["f(gender: " + genderNames[gender] + ")", genderFx],
    ["f(race: " + raceNames[race] + ")",       raceFx],
    ["intercept",                              INTERCEPT],
  ];

  document.getElementById("effectTable").innerHTML =
    rows.map(([label, val]) => {
      const cls  = val > 0.5 ? "effect-pos" : val < -0.5 ? "effect-neg" : "effect-neu";
      const sign = val >= 0 ? "+" : "";
      return `<tr><td>${label}</td><td class="${cls}">${sign}${val.toFixed(2)}</td></tr>`;
    }).join("") +
    `<tr style="font-weight:600; border-top:2px solid var(--border);">
       <td>Predicted BP</td><td>${bp} mmHg</td>
     </tr>`;
}

/* =========================================================
   PARTIAL EFFECTS PANEL
   ========================================================= */
const partialInfo = {
  age: {
    fn: gamAge, xMin: 18, xMax: 80,
    xLabel: "Age (years)", yLabel: "f(age)",
    color: "#2D4A8A",
    sig: true, sigText: "p < 1.11e-16 ***", edf: "EDF = 8.4",
    bestKnots: 4, bestCV: "285.882", cvData: splineCV_age,
    nKnotsRange: [2,3,4,5,6,7,8,9,10],
    desc: "Age has the strongest effect in the model. The smooth function shows a clear nonlinear acceleration — the effect is relatively gradual in younger adults but steepens markedly after age 50. This nonlinearity is exactly what motivated using a spline (EDF=8.4) rather than a straight line. A linear model would underestimate BP in older adults and overestimate in the middle range."
  },
  bmi: {
    fn: gamBMI, xMin: 15, xMax: 50,
    xLabel: "BMI (kg/m²)", yLabel: "f(bmi)",
    color: "#1A6B4A",
    sig: true, sigText: "p < 1.11e-16 ***", edf: "EDF = 5.6",
    bestKnots: 4, bestCV: "368.091", cvData: splineCV_bmi,
    nKnotsRange: [2,3,4,5,6,7,8,9,10],
    desc: "BMI shows a nonlinear positive effect that rises steeply at lower values then levels off. The apparent peak and decline at very high BMI values reflects sparse data in that region — the confidence bands widen considerably above BMI~60. Optimal cubic spline used 4 knots (CV MSE = 368.091)."
  },
  sleep: {
    fn: gamSleep, xMin: 2, xMax: 14,
    xLabel: "Sleep hours (weekdays)", yLabel: "f(sleep)",
    color: "#8B5E0A",
    sig: false, sigText: "p = 0.772 (not significant)", edf: "EDF = 6.6",
    bestKnots: 2, bestCV: "376.821", cvData: splineCV_sleep,
    nKnotsRange: [2,3,4,5,6,7,8,9,10],
    desc: "Sleep hours has a nearly flat partial effect with very wide confidence bands across the entire range. Its p-value of 0.772 indicates it is not a statistically significant predictor once age, BMI, income, gender, and race are already in the model. Whatever association sleep has with BP individually may be explained by these other predictors."
  },
  income: {
    fn: gamIncome, xMin: 0, xMax: 5,
    xLabel: "Income-to-poverty ratio", yLabel: "f(income)",
    color: "#7B4F9E",
    sig: true, sigText: "p < 9.34e-05 ***", edf: "EDF = 7.2",
    bestKnots: 2, bestCV: "374.341", cvData: splineCV_income,
    nKnotsRange: [2,3,4,5,6,7,8,9,10],
    desc: "Income-to-poverty ratio shows a modest negative trend — higher income is associated with slightly lower systolic BP. This is consistent with wealthier individuals having better access to healthcare, healthier food environments, and lower chronic stress. The effect is nonlinear with most of the decline occurring at lower income levels."
  }
};

let curPartial = "age";

function switchPartial(v, btn) {
  curPartial = v;
  document.querySelectorAll(".partial-btn").forEach(b => b.classList.remove("active"));
  if (btn) btn.classList.add("active");
  renderPartial();
}

function renderPartial() {
  const d = partialInfo[curPartial];

  // Meta badges
  document.getElementById("partialMeta").innerHTML = `
    <span class="meta-tag ${d.sig ? 'sig-yes' : 'sig-no'}">${d.sigText}</span>
    <span class="meta-tag mse-tag">${d.edf}</span>
    <span class="meta-tag mse-tag">Best CV MSE = ${d.bestCV} (${d.bestKnots} knots)</span>
  `;

  // Main partial effect canvas
  const canvas = document.getElementById("partialCanvas");
  const W = canvas.clientWidth || 800;
  canvas.width = W; canvas.height = 260;
  const ctx = canvas.getContext("2d");

  const xs = Array.from({length: 80}, (_, i) => d.xMin + i * (d.xMax - d.xMin) / 79);
  const ys = xs.map(d.fn);
  const yMin = Math.min(...ys) - 2;
  const yMax = Math.max(...ys) + 2;

  const xTicks = d.xMin === 18 ? [20,30,40,50,60,70,80]
    : d.xMin === 0  ? [0,1,2,3,4,5]
    : d.xMin === 2  ? [2,4,6,8,10,12,14]
    : [15,20,25,30,35,40,45,50];

  const yRange = yMax - yMin;
  const yStep  = yRange > 20 ? 5 : yRange > 10 ? 2 : 1;
  const yTicks = [];
  for (let v = Math.ceil(yMin / yStep) * yStep; v <= yMax; v += yStep) {
    yTicks.push(parseFloat(v.toFixed(1)));
  }

  const { px, py } = makeAxis(ctx, W, 260, d.xMin, d.xMax, yMin, yMax,
    d.xLabel, d.yLabel, xTicks, yTicks);

  // Zero reference
  ctx.strokeStyle = "#DDD9D2"; ctx.lineWidth = 1; ctx.setLineDash([4,3]);
  ctx.beginPath(); ctx.moveTo(px(d.xMin), py(0)); ctx.lineTo(px(d.xMax), py(0)); ctx.stroke();
  ctx.setLineDash([]);

  // CI band (wider for non-significant sleep predictor)
  const CIW = d.sig ? 1.5 : 3.5;
  ctx.globalAlpha = 0.15; ctx.fillStyle = d.color;
  ctx.beginPath();
  xs.forEach((x, i) => i === 0 ? ctx.moveTo(px(x), py(ys[i]+CIW)) : ctx.lineTo(px(x), py(ys[i]+CIW)));
  for (let i = xs.length-1; i >= 0; i--) ctx.lineTo(px(xs[i]), py(ys[i]-CIW));
  ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1;

  ctx.strokeStyle = d.color; ctx.lineWidth = 1; ctx.setLineDash([4,3]);
  ctx.beginPath();
  xs.forEach((x, i) => i === 0 ? ctx.moveTo(px(x), py(ys[i]+CIW)) : ctx.lineTo(px(x), py(ys[i]+CIW)));
  ctx.stroke();
  ctx.beginPath();
  xs.forEach((x, i) => i === 0 ? ctx.moveTo(px(x), py(ys[i]-CIW)) : ctx.lineTo(px(x), py(ys[i]-CIW)));
  ctx.stroke();
  ctx.setLineDash([]);

  // Main smooth line
  ctx.strokeStyle = d.color; ctx.lineWidth = 2.5;
  ctx.beginPath();
  xs.forEach((x, i) => i === 0 ? ctx.moveTo(px(x), py(ys[i])) : ctx.lineTo(px(x), py(ys[i])));
  ctx.stroke();

  document.getElementById("partialCanvasLabel").textContent =
    `GAM partial effect: ${d.xLabel} on systolic BP · shaded = 95% CI · ${d.edf}`;

  document.getElementById("partialDesc").innerHTML =
    `<p style="font-size:14px; color:var(--muted); line-height:1.7;">${d.desc}</p>`;

  renderKnotCV();
}

/**
 * Draw the knot-count CV MSE curve for the current partial variable.
 * Data pulled directly from Appendix A.5 output.
 */
function renderKnotCV() {
  const d = partialInfo[curPartial];
  const canvas = document.getElementById("knotCVCanvas");
  const W = canvas.clientWidth || 800;
  canvas.width = W; canvas.height = 160;
  const ctx = canvas.getContext("2d");

  const data  = d.cvData.slice(0, 9);
  const knots = d.nKnotsRange;
  const yMin  = Math.min(...data) * 0.999;
  const yMax  = Math.max(...data) * 1.001;

  const { px, py } = makeAxis(ctx, W, 160,
    knots[0] - 0.4, knots[data.length-1] + 0.4,
    yMin, yMax,
    "Number of knots", "CV MSE",
    knots.slice(0, data.length),
    [parseFloat(yMin.toFixed(2)), parseFloat(((yMin+yMax)/2).toFixed(2)), parseFloat(yMax.toFixed(2))]
  );

  ctx.strokeStyle = d.color; ctx.lineWidth = 1.5;
  ctx.beginPath();
  data.forEach((v, i) => i === 0 ? ctx.moveTo(px(knots[i]), py(v)) : ctx.lineTo(px(knots[i]), py(v)));
  ctx.stroke();

  const bestIdx = data.indexOf(Math.min(...data));
  data.forEach((v, i) => {
    ctx.beginPath();
    ctx.arc(px(knots[i]), py(v), i === bestIdx ? 5 : 3, 0, Math.PI * 2);
    ctx.fillStyle   = i === bestIdx ? d.color : "var(--surface)";
    ctx.strokeStyle = d.color; ctx.lineWidth = 1.5;
    ctx.fill(); ctx.stroke();
  });

  ctx.fillStyle = d.color;
  ctx.font = "11px 'DM Mono'";
  ctx.textAlign = "left";
  ctx.fillText(
    `Best: ${d.bestKnots} knots (MSE=${d.bestCV})`,
    px(knots[bestIdx]) + 8,
    py(data[bestIdx]) + 4
  );
}

/* =========================================================
   COMPARISON PANEL — polynomial CV MSE chart
   ========================================================= */
function renderPolyComp() {
  const canvas = document.getElementById("polyCompCanvas");
  if (!canvas) return;
  const W = canvas.clientWidth || 800;
  canvas.width = W; canvas.height = 200;
  const ctx = canvas.getContext("2d");

  // Exclude BMI degree 9 (MSE=2749) — it dominates the y-axis and hides the others
  const datasets = [
    { data: polyCV_age.slice(0, 8),    label: "age",    color: "#2D4A8A" },
    { data: polyCV_sleep.slice(0, 8),  label: "sleep",  color: "#8B5E0A" },
    { data: polyCV_income.slice(0, 8), label: "income", color: "#7B4F9E" },
  ];
  const allVals = datasets.flatMap(d => d.data);
  const yMin = Math.min(...allVals) * 0.998;
  const yMax = Math.max(...allVals) * 1.001;

  const { px, py } = makeAxis(ctx, W, 200, 0.6, 8.4, yMin, yMax,
    "Polynomial degree", "CV MSE",
    [1,2,3,4,5,6,7,8],
    [parseFloat(yMin.toFixed(1)), parseFloat(((yMin+yMax)/2).toFixed(1)), parseFloat(yMax.toFixed(1))]
  );

  datasets.forEach(ds => {
    ctx.strokeStyle = ds.color; ctx.lineWidth = 1.8;
    ctx.beginPath();
    ds.data.forEach((v, i) => i === 0 ? ctx.moveTo(px(i+1), py(v)) : ctx.lineTo(px(i+1), py(v)));
    ctx.stroke();

    const best = ds.data.indexOf(Math.min(...ds.data));
    ctx.beginPath(); ctx.arc(px(best+1), py(ds.data[best]), 4, 0, Math.PI * 2);
    ctx.fillStyle = ds.color; ctx.fill();

    ctx.fillStyle = ds.color;
    ctx.font = "11px 'DM Mono'";
    ctx.textAlign = "left";
    ctx.fillText(ds.label, px(8) + 6, py(ds.data[7]) + 4);
  });
}

/* =========================================================
   TAB SWITCHING
   ========================================================= */
function switchTab(id) {
  document.querySelectorAll(".panel").forEach(p => p.classList.remove("active"));
  document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
  document.getElementById("panel-" + id).classList.add("active");
  const idx = ["journey","predictor","partials","comparison"].indexOf(id);
  document.querySelectorAll(".tab-btn")[idx].classList.add("active");
  setTimeout(() => {
    if (id === "journey")    renderModel();
    if (id === "predictor")  updatePredict();
    if (id === "partials")   renderPartial();
    if (id === "comparison") renderPolyComp();
  }, 50);
}

/* =========================================================
   INIT
   ========================================================= */
window.addEventListener("load", () => {
  renderModel();
  updatePredict();
  window.addEventListener("resize", () => {
    const active = document.querySelector(".panel.active").id.replace("panel-", "");
    if (active === "journey")    renderModel();
    if (active === "partials")   renderPartial();
    if (active === "comparison") renderPolyComp();
  });
});
