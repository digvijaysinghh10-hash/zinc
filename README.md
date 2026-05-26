# Zinc-Ion Battery Molecular Dynamics (MD) Visualizer

A premium, interactive web-based visualization dashboard designed to analyze and compare molecular dynamics (MD) electrolyte structures in Zinc-ion batteries. This tool highlights the structural changes and self-diffusion characteristics comparing the **DMTU Co-solvent System** and the **Bare ZnSO₄ System** under varying applied potentials (0 V, 0.5 V, 1 V, 1.5 V).

---

## 🚀 Key Features

*   **Interactive Dual-Axis RDF Plotter:** Visualize radial distribution function $g(r)$ and cumulative coordination number $N(r)$ simultaneously, with dynamic auto-scaling and first solvation shell peak annotations.
*   **Self-Diffusion Coefficient Explorer:** Compare Zn²⁺, SO₄²⁻, and H₂O self-diffusion coefficients ($D$) vs. applied voltages in both linear and logarithmic scales.
*   **MSD Trajectory Viewer:** Graph Mean Squared Displacement (MSD) over time with linear regression fit overlays matching the 25%–100% fitting window.
*   **High-Resolution Plot Gallery:** An integrated gallery to zoom in and download 300 DPI publication-grade Matplotlib figures.
*   **Sleek Glassmorphic Interface:** A modern, state-of-the-art dark theme by default, with responsive layouts and Lucide icon integrations.

---

## 📂 Project Architecture

```text
├── index.html              # Standalone React App (Zero-setup browser launcher)
├── data.js                 # Compiled lightweight JS database (bypasses browser CORS)
├── data.json               # Compiled structured JSON database
├── extract_data.py         # Python pipeline to process LAMMPS outputs
├── analyze_md.py           # Original Matplotlib analysis & plotting script
├── summary_data.md         # Quantitative summary database table
├── plots/                  # Folder containing high-res pre-rendered Matplotlib plots
└── visualizer/             # Modular Vite + React + Recharts production project
    ├── package.json
    ├── vite.config.js
    ├── index.html
    ├── src/
    │   ├── main.jsx
    │   ├── App.jsx         # Modular React components with Recharts
    │   ├── index.css       # Premium custom theme stylesheet
    │   └── data.json       # Source JSON database
    └── public/
        └── plots/          # Static pre-rendered assets
```

---

## ⚙️ How to Run Locally

### Method A: Standalone Viewer (Instant Access)
Since the visualizer is compiled to use an offline-compatible Javascript database (`data.js`), you can open it **immediately** without installing any runtime dependencies:

1. Double-click the `index.html` file at the root of the workspace.
2. Alternatively, launch a fast Python web server in your terminal:
   ```bash
   python -m http.server 8000
   ```
   Then navigate to `http://localhost:8000` in your web browser.

---

### Method B: Vite React App (For Developers)
If you have **Node.js** and **NPM** installed, you can build and run the fully modular Vite development server:

1. Navigate to the visualizer directory:
   ```bash
   cd visualizer
   ```
2. Install standard dependencies:
   ```bash
   npm install
   ```
3. Boot up the local development hot-reload server:
   ```bash
   npm run dev
   ```
4. Open `http://localhost:3000` in your browser.

---

## 📊 Scientific Insights Served

1.  **DMTU Solvation Displacement:** The addition of Dimethylthiourea (DMTU) to the ZnSO₄ electrolyte restructures the first Zn²⁺ solvation sheath. S-atoms in DMTU coordinate directly to Zn²⁺, displacing water oxygen ($Ow$) and dropping the coordination number of Zn-Ow from **~11** to **0.01**. This suppresses water-induced side reactions (hydrogen evolution, dendrite growth) at the anode.
2.  **Voltage Diffusion Acceleration:** Ion self-diffusion coefficients $D$ increase by nearly **two orders of magnitude** (e.g. Zinc $D$ shifts from $1.0\times 10^{-7}\,\mathrm{cm^2/s}$ at 0 V to $5.5\times 10^{-6}\,\mathrm{cm^2/s}$ at 1.5 V) due to severe electrostatic migration gradients.
