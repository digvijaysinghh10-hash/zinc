import os
import json
import numpy as np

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

TIMESTEP_FS = 1.0

def parse_msd(filepath):
    steps = []
    zn_msd = []
    so4_msd = []
    wat_msd = []
    dmtu_msd = []
    
    with open(filepath, 'r') as f:
        f.readline() # Header names
        f.readline() # TimeStep c_MSD_ZN[1] ...
        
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
    subdir = os.path.join(base_dir, sys_name, voltage)
    if not os.path.exists(subdir):
        return None
        
    pattern = SYSTEMS[sys_name]['rdf_patterns'][voltage]
    pair_lower = pair.lower()
    pattern_lower = pattern.lower()
    
    for f in os.listdir(subdir):
        name_lower = f.lower()
        if 'rdf' in name_lower and pair_lower in name_lower and pattern_lower in name_lower and name_lower.endswith('.dat'):
            return os.path.join(subdir, f)
            
    for f in os.listdir(subdir):
        name_lower = f.lower()
        if 'rdf' in name_lower and pair_lower in name_lower and name_lower.endswith('.dat'):
            return os.path.join(subdir, f)
            
    return None

def calculate_diffusion(step, msd, start_fraction=0.25, end_fraction=1.0):
    time_ns = step * TIMESTEP_FS * 1e-6
    n_points = len(step)
    start_idx = int(n_points * start_fraction)
    end_idx = int(n_points * end_fraction)
    
    t_fit = time_ns[start_idx:end_idx]
    msd_fit = msd[start_idx:end_idx]
    
    slope, intercept = np.polyfit(t_fit, msd_fit, 1)
    D_A2_ns = slope / 6.0
    D_cm2_s = D_A2_ns * 1e-7
    
    y_pred = slope * t_fit + intercept
    ss_res = np.sum((msd_fit - y_pred) ** 2)
    ss_tot = np.sum((msd_fit - np.mean(msd_fit)) ** 2)
    r_squared = 1 - (ss_res / ss_tot) if ss_tot > 0 else 0
    
    return D_cm2_s, r_squared, slope, intercept

def downsample_array(arr, target_len=200):
    if len(arr) <= target_len:
        return arr.tolist()
    indices = np.linspace(0, len(arr) - 1, target_len, dtype=int)
    return arr[indices].tolist()

def main():
    base_dir = os.path.dirname(os.path.abspath(__file__))
    print(f"Reading data from: {base_dir}")
    
    database = {
        'voltages': VOLTAGES,
        'voltage_labels': VOLTAGE_LABELS,
        'systems': {
            'dmtu': {'label': SYSTEMS['dmtu']['label'], 'color': '#ff7f0e'},
            'znso4': {'label': SYSTEMS['znso4']['label'], 'color': '#1f77b4'}
        },
        'diffusion_summary': [],
        'msd_data': {},
        'rdf_data': {}
    }
    
    # Process MSD and Diffusion
    for sys_name in SYSTEMS:
        database['msd_data'][sys_name] = {}
        for v in VOLTAGES:
            subdir = os.path.join(base_dir, sys_name, v)
            msd_filename = SYSTEMS[sys_name]['msd_patterns'][v]
            msd_path = os.path.join(subdir, msd_filename)
            
            if not os.path.exists(msd_path):
                print(f"  [Warning] MSD file missing: {msd_path}")
                continue
                
            msd_res = parse_msd(msd_path)
            steps = msd_res['step']
            time_ns = steps * TIMESTEP_FS * 1e-6
            
            # Downsample and save MSD curves
            database['msd_data'][sys_name][v] = {
                'time_ns': downsample_array(time_ns, 200),
                'species': {}
            }
            
            for species in ['Zn', 'SO4', 'Wat', 'DMTU']:
                if species == 'DMTU' and sys_name != 'dmtu':
                    continue
                if msd_res[species] is not None:
                    # Calculate Diffusion
                    D, R2, slope, intercept = calculate_diffusion(steps, msd_res[species])
                    
                    # Store in MSD database
                    database['msd_data'][sys_name][v]['species'][species] = {
                        'msd': downsample_array(msd_res[species], 200),
                        'D': D,
                        'R2': R2,
                        'slope': slope,
                        'intercept': intercept
                    }
                    
                    # We will compile the RDF peak later
                    # Let's save a summary entry
                    summary_item = {
                        'system': sys_name,
                        'voltage': v,
                        'species': species,
                        'D': D,
                        'R2': R2,
                        'first_peak_r': None,
                        'first_peak_g': None,
                        'cn_val': None
                    }
                    database['diffusion_summary'].append(summary_item)
                    print(f"[{sys_name.upper()} - {v}V - {species}] D={D:.4e} cm2/s, R2={R2:.4f}")

    # Process RDF Data
    PAIRS = ['Zn_Ow', 'Zn_S', 'Zn_Os', 'Zn_DMTU']
    for sys_name in SYSTEMS:
        database['rdf_data'][sys_name] = {}
        for v in VOLTAGES:
            database['rdf_data'][sys_name][v] = {}
            for pair in PAIRS:
                if pair == 'Zn_DMTU' and sys_name != 'dmtu':
                    continue
                    
                rdf_path = find_rdf_file(base_dir, sys_name, v, pair)
                rdf_res = parse_and_average_rdf(rdf_path)
                
                if rdf_res is not None:
                    r, g, cn = rdf_res
                    
                    # Filter range: r <= 8.0
                    mask_range = r <= 8.0
                    r_f = r[mask_range]
                    g_f = g[mask_range]
                    cn_f = cn[mask_range]
                    
                    # Find first peak details
                    peak_r = 0.0
                    peak_g = 0.0
                    cn_val = 0.0
                    
                    # RDF peaks are typically found below 4.0 A
                    peak_mask = r_f < 3.0
                    if np.any(peak_mask):
                        peak_idx = np.argmax(g_f[peak_mask])
                        peak_r = float(r_f[peak_mask][peak_idx])
                        peak_g = float(g_f[peak_mask][peak_idx])
                        
                        # Find minimum after peak for coordination number boundary
                        min_mask = (r_f > peak_r) & (r_f < 3.5)
                        if np.any(min_mask):
                            min_idx = np.argmin(g_f[min_mask])
                            min_r = r_f[min_mask][min_idx]
                            cn_val = float(cn_f[r_f <= min_r][-1])
                        else:
                            cn_val = float(cn_f[r_f <= 2.8][-1])
                    
                    # Update summary entry if it's Zn-Ow and species is Zn
                    if pair == 'Zn_Ow':
                        for item in database['diffusion_summary']:
                            if item['system'] == sys_name and item['voltage'] == v and item['species'] == 'Zn':
                                item['first_peak_r'] = peak_r
                                item['first_peak_g'] = peak_g
                                item['cn_val'] = cn_val
                                
                    # Downsample RDF curves to 150 points
                    database['rdf_data'][sys_name][v][pair] = {
                        'r': downsample_array(r_f, 150),
                        'g': downsample_array(g_f, 150),
                        'cn': downsample_array(cn_f, 150),
                        'peak_r': peak_r,
                        'peak_g': peak_g,
                        'cn_at_min': cn_val
                    }
                    print(f"  [RDF {sys_name.upper()} - {v}V - {pair}] peak={peak_r:.2f} A, CN={cn_val:.2f}")

    # Output Data as JSON
    json_path = os.path.join(base_dir, 'data.json')
    with open(json_path, 'w') as jf:
        json.dump(database, jf, indent=2)
    print(f"\nSaved structured JSON database to: {json_path}")
    
    # Output Data as JS (with a global variable to avoid CORS in file://)
    js_path = os.path.join(base_dir, 'data.js')
    with open(js_path, 'w') as jsf:
        jsf.write("// Molecular Dynamics Database\n")
        jsf.write("window.MD_DATA = ")
        json.dump(database, jsf)
        jsf.write(";\n")
    print(f"Saved Javascript database to: {js_path}")

if __name__ == '__main__':
    main()
