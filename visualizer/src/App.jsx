import React, { useState, useMemo } from 'react';
import { 
  Activity, Sun, Moon, LayoutDashboard, TrendingUp, Fingerprint, 
  BarChart2, Image as ImageIcon, AlertTriangle, X, ZoomIn
} from 'lucide-react';
import { 
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, 
  CartesianGrid, Tooltip, Legend, ReferenceLine 
} from 'recharts';

// Import Compiled Molecular Dynamics Database
import mdData from './data.json';

export default function App() {
  const [theme, setTheme] = useState('dark');
  const [activeTab, setActiveTab] = useState('dashboard');
  
  // Selectors State
  const [selectedSystem, setSelectedSystem] = useState('dmtu');
  const [selectedVoltage, setSelectedVoltage] = useState('1.5');
  const [selectedPair, setSelectedPair] = useState('Zn_Ow');
  const [selectedSpecies, setSelectedSpecies] = useState('Zn');
  const [axisType, setAxisType] = useState('log'); // log vs linear
  
  // High-res plot modal
  const [activeModalImg, setActiveModalImg] = useState(null);

  // Toggle Theme
  const toggleTheme = () => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
    document.documentElement.setAttribute('data-theme', nextTheme);
  };

  // 1. Compute Stats for Overview Dashboard
  const dashboardStats = useMemo(() => {
    if (!mdData) return { D: 0, R2: 0, first_peak_r: 0, first_peak_g: 0, cn_val: 0 };
    const activeSummary = mdData.diffusion_summary.find(
      item => item.system === selectedSystem && item.voltage === selectedVoltage && item.species === 'Zn'
    );
    return activeSummary || { D: 0, R2: 0, first_peak_r: 0, first_peak_g: 0, cn_val: 0 };
  }, [selectedSystem, selectedVoltage]);

  // 2. Format Data for Diffusion Chart
  const diffusionChartData = useMemo(() => {
    if (!mdData) return [];
    return mdData.voltages.map(v => {
      const dmtuItem = mdData.diffusion_summary.find(
        s => s.system === 'dmtu' && s.voltage === v && s.species === selectedSpecies
      );
      const bareItem = mdData.diffusion_summary.find(
        s => s.system === 'znso4' && s.voltage === v && s.species === selectedSpecies
      );
      return {
        name: mdData.voltage_labels[v],
        dmtu: dmtuItem ? dmtuItem.D : null,
        bare: bareItem ? bareItem.D : null
      };
    });
  }, [selectedSpecies]);

  // 3. Format Data for RDF Chart
  const rdfChartData = useMemo(() => {
    if (!mdData) return [];
    const activeRDF = mdData.rdf_data[selectedSystem]?.[selectedVoltage]?.[selectedPair];
    if (!activeRDF) return [];
    
    return activeRDF.r.map((r, i) => ({
      r: Number(r.toFixed(3)),
      g: Number(activeRDF.g[i].toFixed(4)),
      cn: Number(activeRDF.cn[i].toFixed(4))
    }));
  }, [selectedSystem, selectedVoltage, selectedPair]);

  const activePeakR = useMemo(() => {
    const activeRDF = mdData?.rdf_data[selectedSystem]?.[selectedVoltage]?.[selectedPair];
    return activeRDF ? activeRDF.peak_r : 0;
  }, [selectedSystem, selectedVoltage, selectedPair]);

  // 4. Format Data for MSD Chart
  const msdChartData = useMemo(() => {
    if (!mdData) return [];
    const activeMSD = mdData.msd_data[selectedSystem]?.[selectedVoltage];
    if (!activeMSD) return [];

    const time = activeMSD.time_ns;
    return time.map((t, idx) => {
      const row = { time: Number(t.toFixed(4)) };
      Object.keys(activeMSD.species).forEach(sp => {
        row[sp] = Number(activeMSD.species[sp].msd[idx].toFixed(4));
        if (sp === selectedSpecies) {
          const spData = activeMSD.species[sp];
          const tMax = time[time.length - 1];
          if (t >= tMax * 0.25) {
            row.fit = Number((spData.slope * t + spData.intercept).toFixed(4));
          } else {
            row.fit = null;
          }
        }
      });
      return row;
    });
  }, [selectedSystem, selectedVoltage, selectedSpecies]);

  const customTooltipFormatter = (value) => {
    if (value === null || value === undefined) return 'N/A';
    return value.toExponential ? value.toExponential(4) : value;
  };

  return (
    <div className="app-container">
      
      {/* -------------------- HEADER -------------------- */}
      <header className="glass-panel">
        <div className="header-logo">
          <Activity className="text-indigo" style={{ width: '28px', height: '28px' }} />
          <div className="header-title">
            <h1>Zinc-Ion Battery Molecular Dynamics Visualizer</h1>
            <p>Comparative analysis of electrolyte structures: DMTU vs Bare ZnSO₄ under Applied Voltages</p>
          </div>
        </div>
        
        <div className="header-actions">
          <button className="btn-toggle" onClick={toggleTheme}>
            {theme === 'dark' ? (
              <Sun style={{ width: '16px', height: '16px' }} />
            ) : (
              <Moon style={{ width: '16px', height: '16px' }} />
            )}
            {theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
          </button>
        </div>
      </header>

      {/* -------------------- MAIN NAVIGATION TABS -------------------- */}
      <div className="nav-tabs" style={{ alignSelf: 'center' }}>
        <button 
          className={`tab-item ${activeTab === 'dashboard' ? 'active' : ''}`}
          onClick={() => setActiveTab('dashboard')}
        >
          <LayoutDashboard style={{ width: '16px', height: '16px' }} />
          Dashboard Overview
        </button>
        <button 
          className={`tab-item ${activeTab === 'diffusion' ? 'active' : ''}`}
          onClick={() => setActiveTab('diffusion')}
        >
          <TrendingUp style={{ width: '16px', height: '16px' }} />
          Diffusion Coefficients
        </button>
        <button 
          className={`tab-item ${activeTab === 'rdf' ? 'active' : ''}`}
          onClick={() => setActiveTab('rdf')}
        >
          <Fingerprint style={{ width: '16px', height: '16px' }} />
          Radial Distribution (RDF)
        </button>
        <button 
          className={`tab-item ${activeTab === 'msd' ? 'active' : ''}`}
          onClick={() => setActiveTab('msd')}
        >
          <BarChart2 style={{ width: '16px', height: '16px' }} />
          Mean Squared Displacement (MSD)
        </button>
        <button 
          className={`tab-item ${activeTab === 'gallery' ? 'active' : ''}`}
          onClick={() => setActiveTab('gallery')}
        >
          <ImageIcon style={{ width: '16px', height: '16px' }} />
          Figures Gallery
        </button>
      </div>

      {/* -------------------- TAB CONTENT -------------------- */}
      
      {/* TAB 1: OVERVIEW DASHBOARD */}
      {activeTab === 'dashboard' && (
        <div className="flex-column-gap-10" style={{ gap: '24px' }}>
          
          {/* SYSTEM SELECTORS */}
          <div className="glass-panel" style={{ padding: '16px 24px', display: 'flex', gap: '24px', alignItems: 'center' }}>
            <span style={{ fontSize: '14px', fontWeight: '600', color: 'var(--text-muted)' }}>ACTIVE SYSTEM:</span>
            <div style={{ display: 'flex', gap: '10px' }}>
              <button 
                className={`btn-toggle ${selectedSystem === 'dmtu' ? 'active' : ''}`}
                onClick={() => setSelectedSystem('dmtu')}
              >
                with DMTU Co-solvent
              </button>
              <button 
                className={`btn-toggle ${selectedSystem === 'znso4' ? 'active' : ''}`}
                onClick={() => setSelectedSystem('znso4')}
              >
                Bare ZnSO₄ System
              </button>
            </div>
            <div style={{ width: '1px', height: '24px', background: 'var(--border-color)' }}></div>
            <span style={{ fontSize: '14px', fontWeight: '600', color: 'var(--text-muted)' }}>APPLIED VOLTAGE:</span>
            <div style={{ display: 'flex', gap: '8px' }}>
              {mdData.voltages.map(v => (
                <button 
                  key={v}
                  className={`btn-toggle ${selectedVoltage === v ? 'active' : ''}`}
                  onClick={() => setSelectedVoltage(v)}
                >
                  {mdData.voltage_labels[v]}
                </button>
              ))}
            </div>
          </div>

          {/* STATS OVERVIEW */}
          <div className="grid-kpis">
            <div className="glass-panel glass-card kpi-card" style={{ '--accent-gradient': 'linear-gradient(135deg, #6366f1, #3b82f6)' }}>
              <span className="kpi-title">Zn²⁺ Self-Diffusion (D)</span>
              <span className="kpi-value">{dashboardStats.D ? dashboardStats.D.toExponential(4) : 'N/A'}</span>
              <span className="kpi-subtitle">cm²/s (Einstein linear fit)</span>
            </div>
            <div className="glass-panel glass-card kpi-card" style={{ '--accent-gradient': 'linear-gradient(135deg, #10b981, #059669)' }}>
              <span className="kpi-title">Einstein Fit R² Value</span>
              <span className="kpi-value">{dashboardStats.R2 ? dashboardStats.R2.toFixed(4) : 'N/A'}</span>
              <span className="kpi-subtitle">Linear regression quality score</span>
            </div>
            <div className="glass-panel glass-card kpi-card" style={{ '--accent-gradient': 'linear-gradient(135deg, #f97316, #ea580c)' }}>
              <span className="kpi-title">Zn-Ow 1st Solvation Peak</span>
              <span className="kpi-value">
                {dashboardStats.first_peak_r ? `${dashboardStats.first_peak_r.toFixed(2)} Å` : 'N/A'}
              </span>
              <span className="kpi-subtitle">Peak magnitude g(r) = {dashboardStats.first_peak_g ? dashboardStats.first_peak_g.toFixed(2) : 'N/A'}</span>
            </div>
            <div className="glass-panel glass-card kpi-card" style={{ '--accent-gradient': 'linear-gradient(135deg, #ec4899, #db2777)' }}>
              <span className="kpi-title">Solvation Coordination (CN)</span>
              <span className="kpi-value">
                {dashboardStats.cn_val !== null ? dashboardStats.cn_val.toFixed(2) : 'N/A'}
              </span>
              <span className="kpi-subtitle">Zn-Ow first solvation shell total</span>
            </div>
          </div>

          {/* GRAPHICAL COMPARISON & QUICK INFO */}
          <div className="dashboard-grid">
            <div className="glass-panel panel-controls">
              <h3>Physical Insight</h3>
              <div className="hint-box" style={{ marginTop: '10px' }}>
                <strong>The Role of DMTU:</strong>
                <p style={{ marginTop: '6px' }}>
                  Adding Dimethylthiourea (DMTU) to the ZnSO₄ electrolyte fundamentally restructures the Zn²⁺ solvation sheath. S-atoms in DMTU coordinate directly to Zn²⁺, displacing H₂O molecules and suppressing the coordination number of Zn-Ow from <b>~11</b> down to <b>0.01</b>!
                </p>
                <p style={{ marginTop: '8px' }}>
                  This displacement prevents water-induced side reactions (dendrite growth, hydrogen evolution) on the anode surface, substantially improving battery performance.
                </p>
              </div>
              
              <div className="hint-box" style={{ marginTop: '10px', background: 'rgba(16, 185, 129, 0.05)', borderLeftColor: '#10b981' }}>
                <strong>Voltage Effects:</strong>
                <p style={{ marginTop: '6px' }}>
                  As applied voltage increases from 0 V to 1.5 V, the self-diffusion coefficient <i>D</i> of Zinc increases by <b>almost two orders of magnitude</b> (from 1e-7 to 5.6e-6 cm²/s) in both systems, indicating rapid electrostatic migration under high potential gradients!
                </p>
              </div>
            </div>

            <div className="glass-panel" style={{ padding: '24px' }}>
              <div className="flex-row-center-between" style={{ marginBottom: '20px' }}>
                <h3 style={{ fontSize: '18px', fontWeight: '600' }}>Quantitative Analysis Database Summary</h3>
                <div className="badge badge-dmtu">DMTU vs Bare ZnSO₄ Comparison</div>
              </div>
              
              <div className="table-container">
                <table>
                  <thead>
                    <tr>
                      <th>System</th>
                      <th>Voltage (V)</th>
                      <th>Species</th>
                      <th>D (cm²/s)</th>
                      <th>R² Score</th>
                      <th>First Peak (Å)</th>
                      <th>Peak Value</th>
                      <th>Coordination No.</th>
                    </tr>
                  </thead>
                  <tbody>
                    {mdData.diffusion_summary.map((row, idx) => (
                      <tr key={idx} style={{
                        background: row.system === selectedSystem && row.voltage === selectedVoltage ? 'rgba(99, 102, 241, 0.08)' : 'transparent'
                      }}>
                        <td>
                          <span className={`badge ${row.system === 'dmtu' ? 'badge-dmtu' : 'badge-bare'}`}>
                            {row.system === 'dmtu' ? 'with DMTU' : 'Bare ZnSO₄'}
                          </span>
                        </td>
                        <td><b>{row.voltage} V</b></td>
                        <td>{row.species}</td>
                        <td style={{ fontFamily: 'JetBrains Mono', fontWeight: '500' }}>{row.D.toExponential(4)}</td>
                        <td style={{ fontFamily: 'JetBrains Mono' }}>{row.R2.toFixed(4)}</td>
                        <td>{row.first_peak_r ? `${row.first_peak_r.toFixed(2)} Å` : 'N/A'}</td>
                        <td>{row.first_peak_g ? row.first_peak_g.toFixed(2) : 'N/A'}</td>
                        <td><b>{row.cn_val !== null ? row.cn_val.toFixed(2) : 'N/A'}</b></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

        </div>
      )}

      {/* TAB 2: DIFFUSION EXPLORER */}
      {activeTab === 'diffusion' && (
        <div className="dashboard-grid">
          
          <div className="glass-panel panel-controls">
            <h3>Diffusion Selectors</h3>
            <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Compare self-diffusion coefficient curves across applied voltages.</p>
            
            <div className="control-group" style={{ marginTop: '10px' }}>
              <span className="control-label">Chemical Species</span>
              <div className="control-buttons-stack">
                <button 
                  className={`btn-toggle ${selectedSpecies === 'Zn' ? 'active' : ''}`}
                  onClick={() => setSelectedSpecies('Zn')}
                >
                  Zinc Ion (Zn²⁺)
                </button>
                <button 
                  className={`btn-toggle ${selectedSpecies === 'SO4' ? 'active' : ''}`}
                  onClick={() => setSelectedSpecies('SO4')}
                >
                  Sulfate Ion (SO₄²⁻)
                </button>
                <button 
                  className={`btn-toggle ${selectedSpecies === 'Wat' ? 'active' : ''}`}
                  onClick={() => setSelectedSpecies('Wat')}
                >
                  Water Molecules (H₂O)
                </button>
                <button 
                  className={`btn-toggle ${selectedSpecies === 'DMTU' ? 'active' : ''}`}
                  onClick={() => setSelectedSpecies('DMTU')}
                >
                  DMTU Co-solvent
                </button>
              </div>
            </div>
            
            <div className="control-group">
              <span className="control-label">Axis Scale Type</span>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button 
                  className={`btn-toggle ${axisType === 'log' ? 'active' : ''}`}
                  style={{ flex: 1 }}
                  onClick={() => setAxisType('log')}
                >
                  Logarithmic Scale
                </button>
                <button 
                  className={`btn-toggle ${axisType === 'linear' ? 'active' : ''}`}
                  style={{ flex: 1 }}
                  onClick={() => setAxisType('linear')}
                >
                  Linear Scale
                </button>
              </div>
            </div>
            
            <div className="hint-box">
              <strong>Einstein Relation:</strong>
              <div className="math-block">
                MSD(t) = 6 · D · t
              </div>
              <p style={{ marginTop: '4px' }}>
                Linear regression fitting is executed strictly between <b>25% and 100%</b> of the simulation time to ignore initial ballistic movement.
              </p>
            </div>
          </div>
          
          <div className="glass-panel" style={{ padding: '24px' }}>
            <div className="flex-row-center-between" style={{ marginBottom: '20px' }}>
              <div>
                <h3 style={{ fontSize: '18px', fontWeight: '600' }}>Self-Diffusion Coefficient D vs Applied Voltage</h3>
                <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '2px' }}>
                  Comparing DMTU containing electrolyte vs Bare ZnSO₄ for <b>{selectedSpecies}</b>
                </p>
              </div>
              <div className="badge badge-bare">Einstein Fitting</div>
            </div>
            
            <ResponsiveContainer width="100%" height={380}>
              <LineChart data={diffusionChartData} margin={{ top: 10, right: 30, left: 20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                <XAxis dataKey="name" stroke="var(--text-muted)" />
                <YAxis 
                  scale={axisType === 'log' ? 'log' : 'auto'} 
                  domain={axisType === 'log' ? ['auto', 'auto'] : [0, 'auto']}
                  stroke="var(--text-muted)"
                  tickFormatter={(val) => val ? val.toExponential(1) : ''} 
                />
                <Tooltip formatter={customTooltipFormatter} />
                <Legend />
                <Line 
                  type="monotone" 
                  dataKey="dmtu" 
                  stroke={mdData.systems.dmtu.color} 
                  strokeWidth={3} 
                  activeDot={{ r: 8 }}
                  name="with DMTU Co-solvent" 
                />
                {selectedSpecies !== 'DMTU' && (
                  <Line 
                    type="monotone" 
                    dataKey="bare" 
                    stroke={mdData.systems.znso4.color} 
                    strokeWidth={3} 
                    activeDot={{ r: 8 }}
                    name="Bare ZnSO₄ System" 
                  />
                )}
              </LineChart>
            </ResponsiveContainer>
          </div>

        </div>
      )}

      {/* TAB 3: RDF SOLVATION SHELL EXPLORER */}
      {activeTab === 'rdf' && (
        <div className="dashboard-grid">
          
          <div className="glass-panel panel-controls">
            <h3>RDF Controls</h3>
            <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Analyze atomic distances and coordination numbers inside solvation shells.</p>
            
            <div className="control-group" style={{ marginTop: '10px' }}>
              <span className="control-label">RDF Pair Interactions</span>
              <div className="control-buttons-stack">
                <button 
                  className={`btn-toggle ${selectedPair === 'Zn_Ow' ? 'active' : ''}`}
                  onClick={() => setSelectedPair('Zn_Ow')}
                >
                  Zn²⁺ - Ow (Water Oxygen)
                </button>
                <button 
                  className={`btn-toggle ${selectedPair === 'Zn_S' ? 'active' : ''}`}
                  onClick={() => setSelectedPair('Zn_S')}
                >
                  Zn²⁺ - S (Sulfate/DMTU Sulfur)
                </button>
                <button 
                  className={`btn-toggle ${selectedPair === 'Zn_Os' ? 'active' : ''}`}
                  onClick={() => setSelectedPair('Zn_Os')}
                >
                  Zn²⁺ - Os (Sulfate Oxygen)
                </button>
                <button 
                  className={`btn-toggle ${selectedPair === 'Zn_DMTU' ? 'active' : ''} ${selectedSystem !== 'dmtu' ? 'disabled' : ''}`}
                  disabled={selectedSystem !== 'dmtu'}
                  onClick={() => setSelectedPair('Zn_DMTU')}
                >
                  Zn²⁺ - DMTU (Complex) {selectedSystem !== 'dmtu' && '(DMTU Only)'}
                </button>
              </div>
            </div>

            <div className="control-group">
              <span className="control-label">System Selection</span>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button 
                  className={`btn-toggle ${selectedSystem === 'dmtu' ? 'active' : ''}`}
                  style={{ flex: 1 }}
                  onClick={() => setSelectedSystem('dmtu')}
                >
                  DMTU System
                </button>
                <button 
                  className={`btn-toggle ${selectedSystem === 'znso4' ? 'active' : ''}`}
                  style={{ flex: 1 }}
                  onClick={() => {
                    setSelectedSystem('znso4');
                    if (selectedPair === 'Zn_DMTU') setSelectedPair('Zn_Ow');
                  }}
                >
                  Bare ZnSO₄
                </button>
              </div>
            </div>
            
            <div className="control-group">
              <span className="control-label">Applied Voltage</span>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                {mdData.voltages.map(v => (
                  <button 
                    key={v}
                    className={`btn-toggle ${selectedVoltage === v ? 'active' : ''}`}
                    onClick={() => setSelectedVoltage(v)}
                  >
                    {v} V
                  </button>
                ))}
              </div>
            </div>
          </div>
          
          <div className="glass-panel" style={{ padding: '24px' }}>
            <div className="flex-row-center-between" style={{ marginBottom: '20px' }}>
              <div>
                <h3 style={{ fontSize: '18px', fontWeight: '600' }}>Radial Distribution g(r) & Coordination Number N(r)</h3>
                <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '2px' }}>
                  Pair: <b>{selectedPair.replace('_', '-')}</b> | System: <b>{selectedSystem === 'dmtu' ? 'with DMTU' : 'Bare ZnSO₄'}</b> | Voltage: <b>{selectedVoltage} V</b>
                </p>
              </div>
              <div className="badge badge-dmtu">Dual Axis Visualizer</div>
            </div>
            
            <ResponsiveContainer width="100%" height={380}>
              <LineChart data={rdfChartData} margin={{ top: 10, right: 30, left: 20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                <XAxis dataKey="r" type="number" domain={[1.5, 6.5]} stroke="var(--text-muted)" />
                <YAxis yAxisId="left" stroke="var(--text-muted)" label={{ value: 'g(r)', angle: -90, position: 'insideLeft' }} />
                <YAxis yAxisId="right" orientation="right" stroke="var(--color-success)" label={{ value: 'N(r)', angle: 90, position: 'insideRight' }} />
                <Tooltip />
                <Legend />
                <Line 
                  yAxisId="left" 
                  type="monotone" 
                  dataKey="g" 
                  stroke={selectedSystem === 'dmtu' ? mdData.systems.dmtu.color : mdData.systems.znso4.color} 
                  strokeWidth={3} 
                  dot={false} 
                  name="g(r) Density" 
                />
                <Line 
                  yAxisId="right" 
                  type="monotone" 
                  dataKey="cn" 
                  stroke="var(--color-success)" 
                  strokeDasharray="5 5" 
                  strokeWidth={2} 
                  dot={false} 
                  name="Coordination N(r)" 
                />
                {activePeakR > 0 && (
                  <ReferenceLine yAxisId="left" x={activePeakR} stroke="#ef4444" label={{ value: `Peak: ${activePeakR} Å`, position: 'top', fill: '#ef4444' }} />
                )}
              </LineChart>
            </ResponsiveContainer>
          </div>

        </div>
      )}

      {/* TAB 4: MSD TIME SERIES */}
      {activeTab === 'msd' && (
        <div className="dashboard-grid">
          
          <div className="glass-panel panel-controls">
            <h3>MSD Options</h3>
            <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Analyze Mean Squared Displacement trajectories.</p>
            
            <div className="control-group" style={{ marginTop: '10px' }}>
              <span className="control-label">Fit Overlay Species</span>
              <div className="control-buttons-stack">
                <button 
                  className={`btn-toggle ${selectedSpecies === 'Zn' ? 'active' : ''}`}
                  onClick={() => setSelectedSpecies('Zn')}
                >
                  Overlay Zn²⁺ Linear Fit
                </button>
                <button 
                  className={`btn-toggle ${selectedSpecies === 'SO4' ? 'active' : ''}`}
                  onClick={() => setSelectedSpecies('SO4')}
                >
                  Overlay SO₄²⁻ Linear Fit
                </button>
                <button 
                  className={`btn-toggle ${selectedSpecies === 'Wat' ? 'active' : ''}`}
                  onClick={() => setSelectedSpecies('Wat')}
                >
                  Overlay H₂O Linear Fit
                </button>
                <button 
                  className={`btn-toggle ${selectedSpecies === 'DMTU' ? 'active' : ''} ${selectedSystem !== 'dmtu' ? 'disabled' : ''}`}
                  disabled={selectedSystem !== 'dmtu'}
                  onClick={() => setSelectedSpecies('DMTU')}
                >
                  Overlay DMTU Fit
                </button>
              </div>
            </div>

            <div className="control-group">
              <span className="control-label">System Selector</span>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button 
                  className={`btn-toggle ${selectedSystem === 'dmtu' ? 'active' : ''}`}
                  style={{ flex: 1 }}
                  onClick={() => setSelectedSystem('dmtu')}
                >
                  DMTU System
                </button>
                <button 
                  className={`btn-toggle ${selectedSystem === 'znso4' ? 'active' : ''}`}
                  style={{ flex: 1 }}
                  onClick={() => {
                    setSelectedSystem('znso4');
                    if (selectedSpecies === 'DMTU') setSelectedSpecies('Zn');
                  }}
                >
                  Bare ZnSO₄
                </button>
              </div>
            </div>
            
            <div className="control-group">
              <span className="control-label">Applied Voltage</span>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                {mdData.voltages.map(v => (
                  <button 
                    key={v}
                    className={`btn-toggle ${selectedVoltage === v ? 'active' : ''}`}
                    onClick={() => setSelectedVoltage(v)}
                  >
                    {v} V
                  </button>
                ))}
              </div>
            </div>
          </div>
          
          <div className="glass-panel" style={{ padding: '24px' }}>
            <div className="flex-row-center-between" style={{ marginBottom: '20px' }}>
              <div>
                <h3 style={{ fontSize: '18px', fontWeight: '600' }}>Mean Squared Displacement (MSD) vs Time</h3>
                <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '2px' }}>
                  System: <b>{selectedSystem === 'dmtu' ? 'with DMTU' : 'Bare ZnSO₄'}</b> | Voltage: <b>{selectedVoltage} V</b>
                </p>
              </div>
              <div className="badge badge-bare">Time Series</div>
            </div>
            
            <ResponsiveContainer width="100%" height={380}>
              <LineChart data={msdChartData} margin={{ top: 10, right: 30, left: 20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                <XAxis dataKey="time" type="number" stroke="var(--text-muted)" label={{ value: 'Time (ns)', position: 'insideBottom', offset: -5 }} />
                <YAxis stroke="var(--text-muted)" label={{ value: 'MSD (Å²)', angle: -90, position: 'insideLeft' }} />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="Zn" stroke="#6366f1" dot={false} strokeWidth={2} name="Zn²⁺" />
                <Line type="monotone" dataKey="SO4" stroke="#f97316" dot={false} strokeWidth={2} name="SO₄²⁻" />
                <Line type="monotone" dataKey="Wat" stroke="#0ea5e9" dot={false} strokeWidth={2} name="H₂O" />
                {selectedSystem === 'dmtu' && (
                  <Line type="monotone" dataKey="DMTU" stroke="#ec4899" dot={false} strokeWidth={2} name="DMTU" />
                )}
                <Line type="monotone" dataKey="fit" stroke="#ef4444" strokeDasharray="4 4" dot={false} strokeWidth={2.5} name={`${selectedSpecies} linear fit (25%-100%)`} />
              </LineChart>
            </ResponsiveContainer>
          </div>

        </div>
      )}

      {/* TAB 5: FIGURES GALLERY */}
      {activeTab === 'gallery' && (
        <div className="flex-column-gap-10" style={{ gap: '20px' }}>
          <div className="glass-panel" style={{ padding: '20px 24px' }}>
            <h3 style={{ fontSize: '18px', fontWeight: '600' }}>High-Resolution Pre-rendered Matplotlib Plots</h3>
            <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '4px' }}>
              These figures were generated directly using <code>analyze_md.py</code> with 300 DPI publication standards.
            </p>
          </div>
          
          <div className="gallery-grid">
            
            <div className="glass-panel glass-card gallery-card" onClick={() => setActiveModalImg('/plots/diffusion_coefficients.png')}>
              <div className="gallery-img-container">
                <img src="/plots/diffusion_coefficients.png" alt="Self-Diffusion Coefficient Plots" />
                <div className="gallery-hover-overlay">
                  <ZoomIn style={{ width: '32px', height: '32px', color: 'white' }} />
                </div>
              </div>
              <h4 style={{ fontWeight: '600', color: 'var(--text-highlight)' }}>Diffusion Coefficients Comparison</h4>
              <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Comparison of Zn²⁺, SO₄²⁻, and H₂O self-diffusion coefficients in a log-scale Einstein relation plot.</p>
            </div>
            
            <div className="glass-panel glass-card gallery-card" onClick={() => setActiveModalImg('/plots/Zn_Ow_comparison.png')}>
              <div className="gallery-img-container">
                <img src="/plots/Zn_Ow_comparison.png" alt="Zn-Ow RDF Comparison" />
                <div className="gallery-hover-overlay">
                  <ZoomIn style={{ width: '32px', height: '32px', color: 'white' }} />
                </div>
              </div>
              <h4 style={{ fontWeight: '600', color: 'var(--text-highlight)' }}>Zn²⁺ - Ow Solvation Structure</h4>
              <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Radial distribution and coordination curves comparing Zn to water oxygen shells.</p>
            </div>

            <div className="glass-panel glass-card gallery-card" onClick={() => setActiveModalImg('/plots/Zn_S_comparison.png')}>
              <div className="gallery-img-container">
                <img src="/plots/Zn_S_comparison.png" alt="Zn-S RDF Comparison" />
                <div className="gallery-hover-overlay">
                  <ZoomIn style={{ width: '32px', height: '32px', color: 'white' }} />
                </div>
              </div>
              <h4 style={{ fontWeight: '600', color: 'var(--text-highlight)' }}>Zn²⁺ - S Sulfate/DMTU Structure</h4>
              <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Radial distribution functions for Zinc to Sulfur interactions in DMTU co-solvent vs Bare ZnSO₄.</p>
            </div>

            <div className="glass-panel glass-card gallery-card" onClick={() => setActiveModalImg('/plots/Zn_Os_comparison.png')}>
              <div className="gallery-img-container">
                <img src="/plots/Zn_Os_comparison.png" alt="Zn-Os RDF Comparison" />
                <div className="gallery-hover-overlay">
                  <ZoomIn style={{ width: '32px', height: '32px', color: 'white' }} />
                </div>
              </div>
              <h4 style={{ fontWeight: '600', color: 'var(--text-highlight)' }}>Zn²⁺ - Os Sulfate Oxygen Structure</h4>
              <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Solvation comparison for Zinc coordinating to sulfate oxygens across all applied potentials.</p>
            </div>

            <div className="glass-panel glass-card gallery-card" onClick={() => setActiveModalImg('/plots/Zn_DMTU_RDF_vs_voltage.png')}>
              <div className="gallery-img-container">
                <img src="/plots/Zn_DMTU_RDF_vs_voltage.png" alt="Zn-DMTU RDF vs Voltage" />
                <div className="gallery-hover-overlay">
                  <ZoomIn style={{ width: '32px', height: '32px', color: 'white' }} />
                </div>
              </div>
              <h4 style={{ fontWeight: '600', color: 'var(--text-highlight)' }}>Zn²⁺ - DMTU Complex Shells</h4>
              <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Radial distribution function specifically for Zn coordinating to DMTU molecules as a function of voltage.</p>
            </div>
            
          </div>
        </div>
      )}

      {/* -------------------- FOOTER -------------------- */}
      <footer className="glass-panel" style={{ padding: '16px 24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12px', color: 'var(--text-muted)' }}>
        <div>Molecular Dynamics Visualization Suite • Fully Local Vite Engine</div>
        <div>Built for pair-programming & high-performance battery electrolyte design</div>
      </footer>

      {/* -------------------- LIGHTBOX MODAL -------------------- */}
      {activeModalImg && (
        <div className="modal-backdrop" onClick={() => setActiveModalImg(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setActiveModalImg(null)}>
              <X style={{ width: '20px', height: '20px' }} />
              Close Detail View
            </button>
            <img src={activeModalImg} alt="Zoomed Plot Detail" />
          </div>
        </div>
      )}

    </div>
  );
}
