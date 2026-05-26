import os
import json
import numpy as np
import matplotlib.pyplot as plt
import matplotlib as mpl

# Set premium visualization styles
mpl.rcParams['figure.dpi'] = 300
mpl.rcParams['font.family'] = 'sans-serif'
mpl.rcParams['font.sans-serif'] = ['Inter', 'Outfit', 'DejaVu Sans', 'Arial']
mpl.rcParams['axes.grid'] = True
mpl.rcParams['grid.alpha'] = 0.3
mpl.rcParams['grid.linestyle'] = '--'
mpl.rcParams['legend.fontsize'] = 9
mpl.rcParams['axes.labelsize'] = 10
mpl.rcParams['axes.titlesize'] = 11
mpl.rcParams['xtick.labelsize'] = 9
mpl.rcParams['ytick.labelsize'] = 9
mpl.rcParams['figure.titlesize'] = 13

# Constants
VOLTAGES = ['0', '0.5', '1', '1.5']
VOLTAGE_LABELS = {
    '0': '0.0 V (No Elec)',
    '0.5': '0.5 V',
    '1': '1.0 V',
    '1.5': '1.5 V'
}

SYSTEMS = {
    'dmtu': {
        'label': 'DMTU System',
        'color': '#ff7f0e', # Vibrant orange
        'msd_patterns': {
            '0': 'msd_dmtu_noelec.out',
            '0.5': 'msd_dmtu_05V.out',
            '1': 'msd_dmtu_1V.out',
            '1.5': 'msd_dmtu_15.out'
        },
        'rdf_patterns': {
            '0': 'dmtu_noelec',
            '0.5': 'dmtu_05V',
            '1': 'dmtu_1V',
            '1.5': 'dmtu_15'
        }
    },
    'znso4': {
        'label': 'Bare ZnSO4 System',
        'color': '#1f77b4', # Sleek blue
        'msd_patterns': {
            '0': 'msd_bare0V.out',
            '0.5': 'msd_bare05.out',
            '1': 'msd_bare1V.out',
            '1.5': 'msd_bare15.out'
        },
        'rdf_patterns': {
            '0': 'bare0V',
            '0.5': 'bare05',
            '1': 'bare1V',
            '1.5': 'bare15'
        }
    }
}

# Assumed simulation timestep (1.0 fs = 1e-15 s)
TIMESTEP_FS = 1.0

def parse_msd(filepath):
    """
    Parses LAMMPS MSD output file.
    Columns: step Zn_x Zn_y Zn_z Zn_tot SO4_x SO4_y SO4_z SO4_tot Wat_x Wat_y Wat_z Wat_tot [DMTU_x DMTU_y DMTU_z DMTU_tot]
    """
    steps = []
    zn_msd = []
    so4_msd = []
    wat_msd = []
    dmtu_msd = []
    
    with open(filepath, 'r') as f:
        # Skip header lines
        f.readline() # Header names
        f.readline() # TimeStep c_MSD_ZN[1] ...
        
        # Read data
        for line in f:
            if line.strip() == "" or line.startswith('#'):
                continue
            parts = line.split()
            if len(parts) >= 13:
                steps.append(float(parts[0]))
                zn_msd.append(float(parts[4]))
                so4_msd.append(float(parts[8]))
                wat_msd.append(float(parts[12]))
                if len(parts) >= 17:
                    dmtu_msd.append(float(parts[16]))
                    
    return {
        'step': np.array(steps),
        'Zn': np.array(zn_msd),
        'SO4': np.array(so4_msd),
        'Wat': np.array(wat_msd),
        'DMTU': np.array(dmtu_msd) if dmtu_msd else None
    }

def parse_and_average_rdf(filepath, fraction=0.5):
    """
    Parses LAMMPS RDF output file and averages the last 'fraction' portion of blocks.
    Each block is:
      TimeStep Number-of-rows
      Row r g(r) cn(r)
    """
    if not filepath or not os.path.exists(filepath):
        return None
        
    blocks_g = []
    blocks_cn = []
    r_vals = []
    
    with open(filepath, 'r') as f:
        # Skip first 3 lines
        for _ in range(3):
            f.readline()
            
        while True:
            header = f.readline()
            if not header:
                break
            parts = header.split()
            if len(parts) != 2:
                break
            num_rows = int(parts[1])
            
            r_block = []
            g_r_block = []
            cn_block = []
            for _ in range(num_rows):
                line = f.readline()
                data = line.split()
                r_block.append(float(data[1]))
                g_r_block.append(float(data[2]))
                cn_block.append(float(data[3]))
                
            if not r_vals:
                r_vals = r_block
            blocks_g.append(g_r_block)
            blocks_cn.append(cn_block)
            
    num_blocks = len(blocks_g)
    if num_blocks == 0:
        return None
    start_idx = int(num_blocks * (1 - fraction))
    avg_g = np.mean(blocks_g[start_idx:], axis=0)
    avg_cn = np.mean(blocks_cn[start_idx:], axis=0)
    return np.array(r_vals), avg_g, avg_cn

def find_rdf_file(base_dir, sys_name, voltage, pair):
    """
    Finds the exact RDF file path for a specific system, voltage, and pair.
    Handles case differences and naming inconsistencies.
    """
    subdir = os.path.join(base_dir, sys_name, voltage)
    if not os.path.exists(subdir):
        return None
        
    pattern = SYSTEMS[sys_name]['rdf_patterns'][voltage]
    
    # Format of pair: 'Zn_Ow', 'Zn_S', 'Zn_Os', etc.
    pair_lower = pair.lower()
    pattern_lower = pattern.lower()
    
    for f in os.listdir(subdir):
        name_lower = f.lower()
        if 'rdf' in name_lower and pair_lower in name_lower and pattern_lower in name_lower and name_lower.endswith('.dat'):
            return os.path.join(subdir, f)
            
    # Fallback to search only by pair and ends with .dat in case naming is slightly different
    for f in os.listdir(subdir):
        name_lower = f.lower()
        if 'rdf' in name_lower and pair_lower in name_lower and name_lower.endswith('.dat'):
            return os.path.join(subdir, f)
            
    return None

def calculate_diffusion(step, msd, start_fraction=0.25, end_fraction=1.0):
    """
    Calculates diffusion coefficient D (cm^2/s) using Einstein relation: MSD = 6Dt
    """
    # Convert step to time in ns
    # time (ns) = step * TIMESTEP_FS (fs) * 1e-6 (ns/fs)
    time_ns = step * TIMESTEP_FS * 1e-6
    
    # Filter production region
    n_points = len(step)
    start_idx = int(n_points * start_fraction)
    end_idx = int(n_points * end_fraction)
    
    t_fit = time_ns[start_idx:end_idx]
    msd_fit = msd[start_idx:end_idx]
    
    # Fit linear slope: y = mx + c
    slope, intercept = np.polyfit(t_fit, msd_fit, 1)
    
    # D (A^2/ns) = slope / 6
    D_A2_ns = slope / 6.0
    
    # Convert to cm^2/s: 1 A^2/ns = 1e-16 cm^2 / 1e-9 s = 1e-7 cm^2/s
    D_cm2_s = D_A2_ns * 1e-7
    
    # R-squared value for quality check
    y_pred = slope * t_fit + intercept
    ss_res = np.sum((msd_fit - y_pred) ** 2)
    ss_tot = np.sum((msd_fit - np.mean(msd_fit)) ** 2)
    r_squared = 1 - (ss_res / ss_tot) if ss_tot > 0 else 0
    
    return D_cm2_s, r_squared

def main():
    base_dir = os.path.dirname(os.path.abspath(__file__))
    plot_dir = os.path.join(base_dir, 'plots')
    os.makedirs(plot_dir, exist_ok=True)
    
    print("Starting MD analysis...")
    print(f"Base Directory: {base_dir}")
    print(f"Plots will be saved to: {plot_dir}\n")
    
    results = {
        'diffusion': {},
        'rdf': {}
    }
    
    # ----------------------------------------------------
    # 1. MSD AND DIFFUSION ANALYSIS
    # ----------------------------------------------------
    print("--- 1. Parsing MSD & Calculating Diffusion Coefficients ---")
    
    diffusion_data = {
        'dmtu': {v: {} for v in VOLTAGES},
        'znso4': {v: {} for v in VOLTAGES}
    }
    
    for sys_name in SYSTEMS:
        print(f"Processing system: {sys_name}")
        for v in VOLTAGES:
            subdir = os.path.join(base_dir, sys_name, v)
            msd_filename = SYSTEMS[sys_name]['msd_patterns'][v]
            msd_path = os.path.join(subdir, msd_filename)
            
            if not os.path.exists(msd_path):
                print(f"  [Warning] MSD file not found: {msd_path}")
                continue
                
            print(f"  Parsing MSD at {v} V...")
            msd_res = parse_msd(msd_path)
            
            # Save MSD data for plotting
            diffusion_data[sys_name][v]['data'] = msd_res
            
            # Calculate D for each species
            diffusion_data[sys_name][v]['D'] = {}
            diffusion_data[sys_name][v]['R2'] = {}
            
            for species in ['Zn', 'SO4', 'Wat', 'DMTU']:
                if species == 'DMTU' and sys_name != 'dmtu':
                    continue
                if msd_res[species] is not None:
                    D, R2 = calculate_diffusion(msd_res['step'], msd_res[species])
                    diffusion_data[sys_name][v]['D'][species] = D
                    diffusion_data[sys_name][v]['R2'][species] = R2
                    print(f"    Species {species}: D = {D:.4e} cm^2/s (R^2 = {R2:.4f})")
                    
    results['diffusion'] = diffusion_data
    
    # Generate Diffusion plots
    # We want a plot of D vs Voltage for each species
    fig, axes = plt.subplots(1, 3, figsize=(15, 4.5), sharey=False)
    species_list = ['Zn', 'SO4', 'Wat']
    species_labels = {'Zn': r'Zn$^{2+}$', 'SO4': r'SO$_4^{2-}$', 'Wat': r'H$_2$O'}
    
    for i, species in enumerate(species_list):
        ax = axes[i]
        
        # Plot Bare ZnSO4
        bare_y = [diffusion_data['znso4'][v]['D'][species] for v in VOLTAGES if v in diffusion_data['znso4'] and species in diffusion_data['znso4'][v]['D']]
        bare_x = [float(v) for v in VOLTAGES if v in diffusion_data['znso4'] and species in diffusion_data['znso4'][v]['D']]
        ax.plot(bare_x, bare_y, marker='o', color=SYSTEMS['znso4']['color'], linewidth=2, label='Bare ZnSO4')
        
        # Plot DMTU
        dmtu_y = [diffusion_data['dmtu'][v]['D'][species] for v in VOLTAGES if v in diffusion_data['dmtu'] and species in diffusion_data['dmtu'][v]['D']]
        dmtu_x = [float(v) for v in VOLTAGES if v in diffusion_data['dmtu'] and species in diffusion_data['dmtu'][v]['D']]
        ax.plot(dmtu_x, dmtu_y, marker='s', color=SYSTEMS['dmtu']['color'], linewidth=2, label='with DMTU')
        
        # Plot DMTU itself if we are on H2O or separately? Let's just focus on comparison
        ax.set_title(f"Diffusion of {species_labels[species]}")
        ax.set_xlabel("Applied Voltage (V)")
        ax.set_ylabel(r"Diffusion Coefficient $D$ (cm$^2$/s)")
        ax.set_xticks([0, 0.5, 1.0, 1.5])
        ax.set_yscale('log')
        ax.legend(frameon=True, facecolor='white', edgecolor='none')
        
    plt.suptitle("Self-Diffusion Coefficient vs Voltage (Einstein Relation Fit)", y=0.98)
    plt.tight_layout()
    plt.savefig(os.path.join(plot_dir, 'diffusion_coefficients.png'), bbox_inches='tight')
    plt.close()
    
    # ----------------------------------------------------
    # 2. RDF ANALYSIS AND SPECIFIC COMPARISONS
    # ----------------------------------------------------
    print("\n--- 2. Parsing RDFs & Plotting Solvation Structure ---")
    
    # We will specifically compare Zn-Ow for bare vs dmtu across all voltages!
    # Let's do this for Zn_Ow, Zn_S, Zn_Os
    PAIRS = ['Zn_Ow', 'Zn_S', 'Zn_Os']
    
    for pair in PAIRS:
        print(f"Plotting comparison for pair: {pair}...")
        fig, axes = plt.subplots(2, 2, figsize=(11, 8.5), sharex=True, sharey=False)
        axes = axes.flatten()
        
        for idx, v in enumerate(VOLTAGES):
            ax = axes[idx]
            ax_cn = ax.twinx() # Dual axis for coordination number
            
            # Parse Bare ZnSO4
            bare_path = find_rdf_file(base_dir, 'znso4', v, pair)
            bare_rdf = parse_and_average_rdf(bare_path)
            
            # Parse DMTU
            dmtu_path = find_rdf_file(base_dir, 'dmtu', v, pair)
            dmtu_rdf = parse_and_average_rdf(dmtu_path)
            
            if bare_rdf is not None:
                r_bare, g_bare, cn_bare = bare_rdf
                # Plot g(r)
                ax.plot(r_bare, g_bare, color=SYSTEMS['znso4']['color'], linewidth=2.0, 
                        label=r'Bare ZnSO$_4$: $g(r)$')
                # Plot cn(r)
                ax_cn.plot(r_bare, cn_bare, color=SYSTEMS['znso4']['color'], linestyle='--', linewidth=1.5,
                           alpha=0.8, label=r'Bare ZnSO$_4$: $N(r)$')
                
            if dmtu_rdf is not None:
                r_dmtu, g_dmtu, cn_dmtu = dmtu_rdf
                # Plot g(r)
                ax.plot(r_dmtu, g_dmtu, color=SYSTEMS['dmtu']['color'], linewidth=2.0, 
                        label=r'with DMTU: $g(r)$')
                # Plot cn(r)
                ax_cn.plot(r_dmtu, cn_dmtu, color=SYSTEMS['dmtu']['color'], linestyle='--', linewidth=1.5,
                           alpha=0.8, label=r'with DMTU: $N(r)$')
            
            ax.set_title(f"Voltage = {VOLTAGE_LABELS[v]}")
            ax.set_xlim(1.5, 6.0) # Focus on first and second coordination shells (1.5 to 6.0 A)
            
            # Set labels
            if idx in [2, 3]:
                ax.set_xlabel(r"Distance $r$ ($\mathrm{\AA}$)")
            if idx in [0, 2]:
                ax.set_ylabel(r"Radial Distribution Function $g(r)$", color='black')
            if idx in [1, 3]:
                ax_cn.set_ylabel(r"Coordination Number $N(r)$", color='black')
                
            # Align grid
            ax.grid(True, which='both', linestyle='--', alpha=0.3)
            
            # Add legends
            if idx == 0:
                # Combine legends from both axes
                lines1, labels1 = ax.get_legend_handles_labels()
                lines2, labels2 = ax_cn.get_legend_handles_labels()
                ax.legend(lines1 + lines2, labels1 + labels2, loc='upper right', frameon=True, facecolor='white', edgecolor='none')
                
        plt.suptitle(f"Solvation Structure Comparison: {pair.replace('_', '-')} (Bare vs DMTU)", y=0.98, weight='bold')
        plt.tight_layout()
        plt.savefig(os.path.join(plot_dir, f'{pair}_comparison.png'), bbox_inches='tight')
        plt.close()
        print(f"  Successfully saved {pair}_comparison.png")
        
    # Let's also plot the Zn-DMTU RDF in the DMTU system to show how DMTU binds to Zn!
    print("Plotting Zn-DMTU RDF in DMTU system...")
    fig, ax = plt.subplots(figsize=(6.5, 4.5))
    ax_cn = ax.twinx()
    
    # Use a gradient color scheme for voltages
    colors_gradient = {'0': '#1a9850', '0.5': '#fee08b', '1': '#fdae61', '1.5': '#d73027'}
    
    for v in VOLTAGES:
        path = find_rdf_file(base_dir, 'dmtu', v, 'Zn_DMTU')
        rdf_data = parse_and_average_rdf(path)
        if rdf_data is not None:
            r, g, cn = rdf_data
            ax.plot(r, g, linewidth=2.0, label=f'{VOLTAGE_LABELS[v]} $g(r)$')
            ax_cn.plot(r, cn, linestyle='--', alpha=0.7, label=f'{VOLTAGE_LABELS[v]} $N(r)$')
            
    ax.set_xlim(1.5, 8.0)
    ax.set_xlabel(r"Distance $r$ ($\mathrm{\AA}$)")
    ax.set_ylabel(r"Radial Distribution Function $g(r)$")
    ax_cn.set_ylabel(r"Coordination Number $N(r)$")
    ax.set_title("Zn - DMTU Solvation Shell Structure vs Applied Voltage")
    ax.legend(loc='upper right', frameon=True, facecolor='white', edgecolor='none')
    plt.tight_layout()
    plt.savefig(os.path.join(plot_dir, 'Zn_DMTU_RDF_vs_voltage.png'), bbox_inches='tight')
    plt.close()
    print("  Successfully saved Zn_DMTU_RDF_vs_voltage.png")
    
    # ----------------------------------------------------
    # 3. PRINT QUANTITATIVE SUMMARY
    # ----------------------------------------------------
    print("\n--- 3. Quantitative Summary Table Data ---")
    
    summary = []
    summary.append("| System | Voltage (V) | Species | D (cm^2/s) | R^2 | first_peak_r (A) | first_peak_g | CN_at_first_shell |")
    summary.append("|---|---|---|---|---|---|---|---|")
    
    for sys_name in SYSTEMS:
        for v in VOLTAGES:
            # Let's get Zn diffusion
            zn_D = diffusion_data[sys_name][v]['D'].get('Zn', 0.0) if v in diffusion_data[sys_name] else 0.0
            zn_R2 = diffusion_data[sys_name][v]['R2'].get('Zn', 0.0) if v in diffusion_data[sys_name] else 0.0
            
            # Let's get Zn-Ow RDF peak and coordination number
            rdf_path = find_rdf_file(base_dir, sys_name, v, 'Zn_Ow')
            rdf_res = parse_and_average_rdf(rdf_path)
            
            if rdf_res is not None:
                r, g, cn = rdf_res
                # Find first peak (within r < 3.0 A)
                mask = r < 3.0
                if np.any(mask):
                    peak_idx = np.argmax(g[mask])
                    peak_r = r[mask][peak_idx]
                    peak_g = g[mask][peak_idx]
                    
                    # CN at first solvation shell boundary (often around r = 2.4 - 2.8 A, let's find the first minimum)
                    # Let's find the minimum after the first peak
                    min_mask = (r > peak_r) & (r < 3.5)
                    if np.any(min_mask):
                        min_idx = np.argmin(g[min_mask])
                        min_r = r[min_mask][min_idx]
                        cn_val = cn[r <= min_r][-1]
                    else:
                        min_r = 2.8
                        cn_val = cn[r <= min_r][-1]
                else:
                    peak_r = 0.0
                    peak_g = 0.0
                    cn_val = 0.0
            else:
                peak_r = 0.0
                peak_g = 0.0
                cn_val = 0.0
                
            summary.append(f"| {SYSTEMS[sys_name]['label']} | {v} V | Zn | {zn_D:.4e} | {zn_R2:.4f} | {peak_r:.2f} | {peak_g:.2f} | {cn_val:.2f} |")
            
    print("\n".join(summary))
    
    # Save the output summary to a text file
    with open(os.path.join(base_dir, 'summary_data.md'), 'w') as sf:
        sf.write("# Quantitative Analysis Summary\n\n")
        sf.write("\n".join(summary))
        
    print("\nAnalysis complete! All figures saved successfully.")

if __name__ == '__main__':
    main()
