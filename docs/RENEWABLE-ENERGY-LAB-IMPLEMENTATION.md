# Renewable Energy Systems Laboratory — Implementation Specification

**Project:** PSC Virtual Laboratory  
**Laboratory:** Renewable Energy Systems Laboratory (RESL)  
**Laboratory ID:** `renewable-energy`  
**Experiment range:** RESL-001 to RESL-004  
**Approved scope:** Expand PSC-VL from 20 to 24 experiments and from 8 to 9 laboratory domains.

## 1. Repository integration

- Production repository: `psc-live/psc-virtual-laboratory`
- Production branch: `main`
- Deployment: GitHub Pages from repository root
- Homepage entry point: `index.html`
- Experiment convention: `experiments/<experiment-slug>/index.html`
- Shared identity: navy `#0b1628`, cyan `#00c2d1`, orange `#e99a19`, light scientific surfaces
- Experiment pages must remain self-contained and responsive, and use the canonical root logo at `../../psc-logo-transparent.png`.

All implementation is isolated on `feature/renewable-energy-systems-lab`. No production-branch changes are made during development.

## 2. Laboratory identity and learning outcomes

**Title:** Renewable Energy Systems Laboratory  
**Short description:** Explore solar photovoltaic conversion, wind energy, solar thermal collection and hybrid renewable energy systems through interactive scientific models.

On completion, learners should be able to:
1. Interpret photovoltaic I–V and P–V characteristics and calculate maximum-power and fill-factor metrics.
2. Explain the dependence of wind-turbine power on wind speed, swept area and tip-speed ratio.
3. Quantify useful heat gain and thermal efficiency in a solar collector.
4. Analyse renewable generation, electrical load, battery state of charge and energy balance in a simplified hybrid system.

## 3. Experiment specifications and scientific models

### RESL-001 — Solar Photovoltaic Cell Characteristics
**Slug:** `solar-photovoltaic-cell`

**Learning objectives**
- Distinguish short-circuit current, open-circuit voltage and maximum-power point.
- Interpret I–V and P–V curves.
- Calculate maximum power, fill factor and conversion efficiency.
- Investigate irradiance and cell-temperature effects.

**Inputs**
- Plane-of-array irradiance (G) (W m⁻²)
- Cell temperature (T_c) (°C)
- Active cell/module area (A) (m²)
- Number of series cells (N_s), where applicable
- Clearly documented reference module parameters.

**Model**
Use a documented single-diode photovoltaic model:
[
I=I_{ph}-I_0\left[\exp\left(\frac{V+IR_s}{nN_sV_T}\right)-1\right]-\frac{V+IR_s}{R_{sh}}
]
with (V_T=kT_c/q). State the temperature and irradiance parameterisation and all assumptions. Numerically solve the implicit current equation for each voltage sample using a bounded, convergence-checked method. Do not silently substitute an ideal linear curve.

**Derived quantities**
- (P(V)=VI(V))
- (P_{max}=\max(P))
- (FF=P_{max}/(V_{oc}I_{sc}))
- (η=P_{max}/(GA)	imes100\%)

**Graphs:** I–V and P–V curves, with the maximum-power point marked. Include a clear note that the simulation is a model, not a measured manufacturer datasheet.

### RESL-002 — Wind Energy Conversion
**Slug:** `wind-energy-conversion`

**Learning objectives**
- Relate wind speed and rotor swept area to available wind power.
- Explain tip-speed ratio and power coefficient.
- Distinguish aerodynamic, mechanical and electrical power.

**Inputs**
- Wind speed (v) (m s⁻¹)
- Air density (ρ) (kg m⁻³)
- Rotor radius (R) (m)
- Rotor angular speed (ω) (rad s⁻¹) or tip-speed ratio
- Blade pitch setting and drivetrain/generator efficiencies.

**Model**
[
P_{wind}=\frac12\rho A v^3,\quad A=\pi R^2
]
[
\lambda=\frac{\omega R}{v},\quad P_{aero}=C_p(\lambda,\beta)P_{wind}
]
Enforce the Betz limit (C_p\leq16/27). Use a documented, smooth pedagogical (C_p) curve with a defined optimum tip-speed ratio and pitch dependence. Electrical output is (P_e=P_{aero}\eta_{drive}\eta_{gen}), subject to explicit cut-in, rated and cut-out operating limits. State that the turbine curve is illustrative rather than a specific commercial turbine's certified power curve.

**Graphs:** Wind power versus wind speed; turbine electrical power versus wind speed; power coefficient versus tip-speed ratio.

### RESL-003 — Solar Thermal Energy Collector
**Slug:** `solar-thermal-collector`

**Learning objectives**
- Determine useful thermal energy transfer to a working fluid.
- Relate flow rate, irradiance and temperature rise.
- Calculate instantaneous collector efficiency.

**Inputs**
- Solar irradiance (G) (W m⁻²)
- Collector aperture area (A_c) (m²)
- Inlet fluid temperature (T_{in}) (°C)
- Ambient temperature (T_a) (°C)
- Mass flow rate ẏ (kg s⁻¹)
- Fluid specific heat (c_p) (J kg⁻¹ K⁻¹)
- Collector heat-removal factor (F_R), optical product ((τα)), and loss coefficient (U_L) (W m⁻² K⁻¹).

**Model**
Use the steady-state Hottel–Whillier form:
[
Q_u=A_cF_R\left[G(\tau\alpha)-U_L(T_{in}-T_a)\right]
]
Clamp useful gain to physically meaningful non-negative values and document the operating range. Calculate:
[
T_{out}=T_{in}+\frac{Q_u}{\dot m c_p},\quad
\eta_{th}=\frac{Q_u}{GA_c}\times100\%
]
Handle zero irradiance and zero flow explicitly; do not divide by zero. Distinguish the idealised steady-state model from transient collector behaviour.

**Graphs:** Useful heat gain and efficiency versus irradiance; outlet temperature versus mass flow rate.

### RESL-004 — Hybrid Renewable Energy System
**Slug:** `hybrid-renewable-energy`

**Learning objectives**
- Interpret time-varying PV and wind generation profiles.
- Analyse load matching, battery charging/discharging and state of charge.
- Distinguish energy supplied, stored, curtailed and unserved.

**Inputs**
- A deterministic 24-hour irradiance profile and wind-speed profile (editable scenario presets).
- PV and wind subsystem ratings and conversion efficiencies.
- Time-varying load profile.
- Battery usable capacity (kWh), initial state of charge, charge/discharge power limits and charge/discharge efficiencies.

**Model**
At each time step, calculate PV and wind power using the validated RESL-001 and RESL-002 model functions. Apply a transparent dispatch order: renewable generation serves load first; surplus charges the battery within power and SOC limits; remaining surplus is curtailed. When generation is below load, discharge the battery within power, efficiency and minimum-SOC limits; remaining demand is unserved. Maintain an explicit energy balance and use a consistent time-step convention.

**Outputs**
- PV, wind, total renewable generation and load (kW).
- Battery charge/discharge power and SOC (%).
- Renewable energy served, curtailed energy and unserved energy (kWh).
- Renewable fraction and loss-of-load energy fraction, with exact definitions.

**Graphs:** 24-hour generation/load time series; battery SOC; stacked energy disposition or equivalent energy-balance view. Clearly label the scenario as a simplified educational dispatch model, not a grid-certified microgrid controller.

## 4. Common experiment-page requirements

Each page should follow PSC-VL's established experiment conventions:
- Clear title, experiment code, level and concise abstract.
- Theory, objectives, apparatus/model, procedure, simulation, observations, analysis and assessment.
- Adjustable controls with units, sensible defaults, validated ranges and visible current values.
- Deterministic calculations and reproducible outputs.
- Live numerical readouts and labelled, responsive scientific plots.
- Observation table with meaningful columns and resettable rows.
- CSV export of the generated observation data.
- At least five meaningful assessment questions with feedback.
- Keyboard-accessible controls, visible focus, semantic labels and mobile-friendly layout.
- Explicit model assumptions, limitations and references for equations.
- No claim of physical measurement; label simulated/model-generated data.

## 5. Homepage integration

Update `index.html` in one coherent change:
1. Add a ninth laboratory card with `data-domain="renewable-energy"`.
2. Add `renewable-energy` to the domain label map used by the experiment filter.
3. Add four experiment cards with matching domain, searchable terms and stable experiment links.
4. Preserve the four-card featured state and existing search/filter behaviour.
5. Update the laboratory and experiment counts/summary text only where the current homepage explicitly states them; do not alter unrelated copy or tracking.
6. Add accessible, lightweight inline SVG artwork consistent with existing lab cards.

## 6. Testing and release gates

- Add unit tests for the renewable-energy scientific model functions, including physical bounds, monotonic relationships where applicable, zero-input cases and numerical edge cases.
- Add browser tests for each experiment page: load, control interaction, graph/readout update, observation generation, CSV export and mobile viewport.
- Add homepage tests for nine visible laboratory domains, four new experiment links, search and domain filtering.
- Run `npm test` and `npm run test:browser`.
- Check all new internal links and browser console errors.
- Review equations, units, assumptions, parameter limits and energy conservation independently.
- Deploy only after all gates pass and the feature branch is reviewed. Keep production `main` untouched until explicit release approval.

## 7. Delivery sequence

1. Implement and validate RESL-001 (photovoltaic model and page).
2. Implement and validate RESL-002 (wind model and page).
3. Implement and validate RESL-003 (solar thermal model and page).
4. Implement RESL-004 using the validated PV and wind model functions.
5. Integrate all four experiments into the homepage.
6. Add scientific unit tests and browser tests; complete the audit.
7. Prepare a release pull request for review.

**Acceptance target:** 9 laboratory domains and 24 experiments, with all four new experiments discoverable, functional, scientifically bounded and responsive.
