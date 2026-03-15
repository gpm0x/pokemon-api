const PER_PAGE = 20;
let allPokemon = [];
let filteredPokemon = [];
let currentPage = 1;
let activeType = '';
let searchQuery = '';
let sortMode = 'id';
let genFilter = '';
let viewMode = 'grid'; // 'grid' or 'list'
let comparisonList = []; // For comparison feature

const statColors = {
    'hp': '#ff3b4e',
    'attack': '#ff7c36',
    'defense': '#ffd700',
    'special-attack': '#b464ff',
    'special-defense': '#00e5ff',
    'speed': '#00ff88'
};

const statLabels = {
    'hp': 'HP',
    'attack': 'ATK',
    'defense': 'DEF',
    'special-attack': 'SPA',
    'special-defense': 'SPD',
    'speed': 'SPD'
};

const typeColors = {
    ghost: '#b8a0ff', fire: '#ff8a75', grass: '#75ffaa', water: '#80c8ff',
    psychic: '#ff99ff', poison: '#d8a0ff', bug: '#d0ff75', electric: '#ffee33',
    ground: '#e8c875', dragon: '#b0a0ff', rock: '#d8c890', fighting: '#ff9a75',
    ice: '#a0f0ff', normal: '#d0d0c0', flying: '#a0d0ff', fairy: '#ffb0e0',
    steel: '#bccedb', dark: '#c0a0e0'
};

/* ── Fetch list with Skeleton Logic ── */
async function fetchPokemonList() {
    renderSkeletons();
    
    try {
        const resp = await fetch('https://pokeapi.co/api/v2/pokemon?limit=649');
        const data = await resp.json();
        allPokemon = data.results.map((p, i) => ({ ...p, id: i + 1 }));
        document.getElementById('total-count').textContent = allPokemon.length;
        applyFilters();
        loadTypeData();
    } catch (e) {
        console.error("Error fetching list:", e);
    }
}

function renderSkeletons() {
    const grid = document.getElementById('grid');
    grid.innerHTML = Array(12).fill('<div class="skeleton-card"></div>').join('');
}

/* ── Load detail data in background ── */
async function loadTypeData() {
    const batchSize = 20;
    for (let i = 0; i < allPokemon.length; i += batchSize) {
        const batch = allPokemon.slice(i, i + batchSize);
        await Promise.all(batch.map(async p => {
            if (p._loaded) return;
            try {
                const d = await fetch(`https://pokeapi.co/api/v2/pokemon/${p.id}`);
                const j = await d.json();
                p._types = j.types.map(t => t.type.name);
                p._height = j.height;
                p._weight = j.weight;
                p._stats = j.stats;
                p._abilities = j.abilities.map(a => a.ability.name);
                p._loaded = true;
            } catch (e) { }
        }));
    }
}

/* ── Filters ── */
function applyFilters() {
    let list = [...allPokemon];

    if (genFilter) {
        const [min, max] = genFilter.split('-').map(Number);
        list = list.filter(p => p.id >= min && p.id <= max);
    }

    if (searchQuery) {
        const q = searchQuery.toLowerCase();
        list = list.filter(p => p.name.includes(q) || String(p.id).includes(q));
    }

    if (activeType) {
        list = list.filter(p => p._types && p._types.includes(activeType));
    }

    list.sort((a, b) => sortMode === 'name' ? a.name.localeCompare(b.name) : a.id - b.id);

    filteredPokemon = list;
    currentPage = 1;
    renderGrid();
    renderPagination();
}

/* ── Render grid ── */
function renderGrid() {
    const grid = document.getElementById('grid');
    grid.className = `grid-container ${viewMode}-mode`; // Switch between grid and list

    const start = (currentPage - 1) * PER_PAGE;
    const page = filteredPokemon.slice(start, start + PER_PAGE);

    document.getElementById('current-page-hud').textContent = currentPage;

    if (page.length === 0) {
        grid.innerHTML = '<div class="empty-state">NENHUM POKÉMON ENCONTRADO — TENTE OUTRO FILTRO</div>';
        return;
    }

    grid.innerHTML = page.map((p, idx) => {
        const num = String(p.id).padStart(4, '0');
        const imgUrl = `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${p.id}.png`;
        const fallUrl = `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${p.id}.png`;
        const types = p._types || [];
        const badges = types.map(t => `<span class="type-badge t-${t}">${t}</span>`).join('');
        const stats = p._stats || [];

        const statBars = ['hp', 'attack', 'defense', 'special-attack', 'special-defense', 'speed'].map(sname => {
            const s = stats.find(x => x.stat.name === sname);
            const val = s ? s.base_stat : '—';
            const pct = s ? Math.min(s.base_stat / 200, 1) : 0;
            const col = statColors[sname];
            return `<div class="stat-row">
  <div class="stat-name">${statLabels[sname]}</div>
  <div class="stat-val" style="color:${col}">${val}</div>
  <div class="stat-bar-wrap">
    <div class="stat-bar" style="background:linear-gradient(90deg,${col},${col}88);width:${Math.round(pct * 100)}%"></div>
  </div>
</div>`;
        }).join('');

        const total = stats.length ? stats.reduce((s, x) => s + x.base_stat, 0) : null;
        const abilities = (p._abilities || []).map(a => `<span class="ability-tag">${a.replace('-', ' ')}</span>`).join('');
        const height = p._height ? (p._height / 10).toFixed(1) + ' m' : '—';
        const weight = p._weight ? (p._weight / 10).toFixed(1) + ' kg' : '—';

        const isSelecting = comparisonList.includes(p.id);

        return `<div class="poke-card ${isSelecting ? 'selecting' : ''}" onclick="handleCardClick(${p.id}, event)" style="animation-delay:${idx * 0.04}s; --type-glow:${typeColors[types[0]] || 'var(--cyan)'}">
<div class="compare-badge">PARA COMPARAR</div>
<div class="corner-decoration tl"></div>
<div class="corner-decoration br"></div>
<div class="card-glow"></div>
<div class="card-img-wrap">
  <span class="poke-number">#${num}</span>
  <img class="poke-img" src="${imgUrl}" alt="${p.name}" loading="lazy" onerror="this.src='${fallUrl}'" />
</div>
<div class="card-info">
  <div class="poke-name">${p.name}</div>
  <div class="type-badges">${badges || '<span style="color:var(--muted);font-size:10px">...</span>'}</div>
</div>
</div>`;
    }).join('');

    // Add mouse tracking for cards
    document.querySelectorAll('.poke-card').forEach(card => {
        card.addEventListener('mousemove', e => {
            const rect = card.getBoundingClientRect();
            card.style.setProperty('--mouseX', `${e.clientX - rect.left}px`);
            card.style.setProperty('--mouseY', `${e.clientY - rect.top}px`);
        });
    });
}

/* ── Interaction Router ── */
function handleCardClick(id, event) {
    if (event.ctrlKey || event.metaKey) {
        // Toggle comparison
        toggleComparison(id);
    } else {
        openDetails(id);
    }
}

function toggleComparison(id) {
    const idx = comparisonList.indexOf(id);
    if (idx === -1) {
        if (comparisonList.length >= 2) comparisonList.shift();
        comparisonList.push(id);
    } else {
        comparisonList.splice(idx, 1);
    }
    renderGrid();
    updateComparisonUI();
    playSound('click');
}

function updateComparisonUI() {
    const overlay = document.getElementById('comparison-overlay') || createComparisonOverlay();
    if (comparisonList.length > 0) {
        overlay.classList.add('active');
        overlay.innerHTML = `
            <div style="font-size:12px; font-weight:700; color:var(--muted)">COMPARANDO: ${comparisonList.length}/2</div>
            <button class="filter-btn" onclick="openComparisonScreen()" ${comparisonList.length < 2 ? 'disabled' : ''}>${comparisonList.length === 2 ? 'VER COMPARAÇÃO' : 'SELECIONE OUTRO'}</button>
            <button class="modal-close" onclick="clearComparison()" style="position:static; margin-left:10px">&times;</button>
        `;
    } else {
        overlay.classList.remove('active');
    }
}

function createComparisonOverlay() {
    const div = document.createElement('div');
    div.id = 'comparison-overlay';
    div.className = 'comparison-overlay';
    document.body.appendChild(div);
    return div;
}

function clearComparison() {
    comparisonList = [];
    updateComparisonUI();
    renderGrid();
}

function openComparisonScreen() {
    if (comparisonList.length < 2) return;
    const p1 = allPokemon.find(x => x.id === comparisonList[0]);
    const p2 = allPokemon.find(x => x.id === comparisonList[1]);
    
    // We can reuse the modal logic for side-by-side comparison
    const overlay = document.getElementById('modal-overlay');
    const left = document.getElementById('modal-left');
    const right = document.getElementById('modal-right');

    left.innerHTML = renderComparisonSide(p1);
    right.innerHTML = renderComparisonSide(p2);
    
    overlay.classList.add('active');
}

function renderComparisonSide(p) {
    const statsData = p._stats.map(s => ({
        label: statLabels[s.stat.name],
        value: s.base_stat
    }));
    return `
        <div style="text-align:center; padding:20px; height:100%; overflow-y:auto">
            <img src="https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${p.id}.png" class="modal-img" style="width:200px; height:200px" />
            <div style="font-size:24px; font-weight:700; text-transform:uppercase; margin:15px 0">${p.name}</div>
            <div class="radar-container">${generateRadarSVG(statsData)}</div>
            <div class="panel-section">
                <div class="panel-row"><span class="panel-key">HP</span><span class="panel-val">${p._stats[0].base_stat}</span></div>
                <div class="panel-row"><span class="panel-key">ATK</span><span class="panel-val">${p._stats[1].base_stat}</span></div>
                <div class="panel-row"><span class="panel-key">DEF</span><span class="panel-val">${p._stats[2].base_stat}</span></div>
            </div>
        </div>
    `;
}

/* ── Modal & Radar Chart ── */
function openDetails(id) {
    const p = allPokemon.find(x => x.id === id);
    if (!p || !p._loaded) return;

    const overlay = document.getElementById('modal-overlay');
    const left = document.getElementById('modal-left');
    const right = document.getElementById('modal-right');

    const num = String(p.id).padStart(4, '0');
    const mainType = p._types[0];
    const imgUrl = `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${p.id}.png`;

    left.innerHTML = `
        <div class="modal-bg-text">${p.name.toUpperCase()}</div>
        <img src="${imgUrl}" class="modal-img" alt="${p.name}">
        <div style="margin-top:20px; text-align:center">
            <div style="font-family:'Share Tech Mono'; color:var(--muted); font-size:14px">ID: #${num}</div>
            <div style="font-size:32px; font-weight:700; color:var(--text); letter-spacing:4px; text-transform:uppercase">${p.name}</div>
            <div class="type-badges" style="justify-content:center; margin-top:10px">
                ${p._types.map(t => `<span class="type-badge t-${t}" style="font-size:12px; padding:4px 15px">${t}</span>`).join('')}
            </div>
        </div>
    `;

    const statsData = p._stats.map(s => ({
        label: statLabels[s.stat.name],
        value: s.base_stat
    }));

    right.innerHTML = `
        <div class="panel-section">
            <div class="panel-label">Análise de Combate (Neural Link)</div>
            <div class="radar-container">
                ${generateRadarSVG(statsData)}
            </div>
        </div>
        <div class="panel-section" style="display:grid; grid-template-columns:1fr 1fr; gap:20px">
            <div>
                <div class="panel-label">Dados Biométricos</div>
                <div class="panel-row"><span class="panel-key">ALTURA</span><span class="panel-val">${(p._height / 10).toFixed(1)} m</span></div>
                <div class="panel-row"><span class="panel-key">PESO</span><span class="panel-val">${(p._weight / 10).toFixed(1)} kg</span></div>
            </div>
            <div>
                <div class="panel-label">Habilidades de Elite</div>
                <div class="abilities-list">
                    ${p._abilities.map(a => `<span class="ability-tag" style="font-size:11px">${a.replace('-', ' ')}</span>`).join('')}
                </div>
            </div>
        </div>
    `;

    overlay.classList.add('active');
    playSound('click');
}

function closeDetails() {
    document.getElementById('modal-overlay').classList.remove('active');
}

function generateRadarSVG(data) {
    const size = 200;
    const center = size / 2;
    const radius = 80;
    const angleStep = (Math.PI * 2) / data.length;
    
    // Grid circles
    let grids = '';
    for(let i=1; i<=5; i++) {
        const r = (radius / 5) * i;
        let points = [];
        for(let j=0; j<data.length; j++) {
            const x = center + r * Math.cos(j * angleStep - Math.PI / 2);
            const y = center + r * Math.sin(j * angleStep - Math.PI / 2);
            points.push(`${x},${y}`);
        }
        grids += `<polygon points="${points.join(' ')}" class="radar-grid" />`;
    }

    // Axes and Labels
    let axes = '';
    let dataPoints = [];
    data.forEach((d, i) => {
        const x = center + radius * Math.cos(i * angleStep - Math.PI / 2);
        const y = center + radius * Math.sin(i * angleStep - Math.PI / 2);
        axes += `<line x1="${center}" y1="${center}" x2="${x}" y2="${y}" class="radar-axis" />`;
        
        // Data point
        const valR = (d.value / 200) * radius;
        const dx = center + valR * Math.cos(i * angleStep - Math.PI / 2);
        const dy = center + valR * Math.sin(i * angleStep - Math.PI / 2);
        dataPoints.push(`${dx},${dy}`);

        // Labels
        const lx = center + (radius + 20) * Math.cos(i * angleStep - Math.PI / 2);
        const ly = center + (radius + 10) * Math.sin(i * angleStep - Math.PI / 2);
        axes += `<text x="${lx}" y="${ly}" class="radar-label" text-anchor="middle">${d.label}</text>`;
    });

    return `
        <svg viewBox="0 0 ${size} ${size}" class="radar-svg">
            ${grids}
            ${axes}
            <polygon points="${dataPoints.join(' ')}" class="radar-area" />
            ${dataPoints.map(p => {
                const [x,y] = p.split(',');
                return `<circle cx="${x}" cy="${y}" r="3" class="radar-point" />`;
            }).join('')}
        </svg>
    `;
}

/* ── Pagination ── */
function renderPagination() {
    const totalPages = Math.ceil(filteredPokemon.length / PER_PAGE);
    const pg = document.getElementById('pagination');
    if (totalPages <= 1) { pg.innerHTML = ''; return; }

    let html = `<button class="page-btn" onclick="goPage(${currentPage - 1})" ${currentPage === 1 ? 'disabled' : ''}>◂ PREV</button>`;

    const pages = new Set([1, totalPages, currentPage]);
    if (currentPage > 1) pages.add(currentPage - 1);
    if (currentPage < totalPages) pages.add(currentPage + 1);

    let prev = null;
    for (const p of [...pages].sort((a, b) => a - b)) {
        if (prev && p - prev > 1) html += `<span style="color:var(--muted);font-size:12px;padding:0 4px">···</span>`;
        html += `<button class="page-btn ${p === currentPage ? 'active' : ''}" onclick="goPage(${p})">${p}</button>`;
        prev = p;
    }

    html += `<button class="page-btn" onclick="goPage(${currentPage + 1})" ${currentPage === totalPages ? 'disabled' : ''}>NEXT ▸</button>`;
    pg.innerHTML = html;
}

function goPage(n) {
    const totalPages = Math.ceil(filteredPokemon.length / PER_PAGE);
    if (n < 1 || n > totalPages) return;
    currentPage = n;
    renderGrid();
    renderPagination();
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ── Event listeners ── */
// Drawer Filters
document.getElementById('open-filters').addEventListener('click', () => {
    document.getElementById('drawer-overlay').classList.add('active');
    playSound('click');
});

document.getElementById('close-filters').addEventListener('click', () => {
    document.getElementById('drawer-overlay').classList.remove('active');
});

document.getElementById('drawer-overlay').addEventListener('click', e => {
    if(e.target === document.getElementById('drawer-overlay')) {
        document.getElementById('drawer-overlay').classList.remove('active');
    }
});

// View Modes
document.getElementById('view-grid').addEventListener('click', () => {
    viewMode = 'grid';
    document.getElementById('view-grid').classList.add('active');
    document.getElementById('view-list').classList.remove('active');
    renderGrid();
    playSound('click');
});

document.getElementById('view-list').addEventListener('click', () => {
    viewMode = 'list';
    document.getElementById('view-list').classList.add('active');
    document.getElementById('view-grid').classList.remove('active');
    renderGrid();
    playSound('click');
});
document.getElementById('start-btn').addEventListener('click', () => {
    const overlay = document.getElementById('intro-overlay');
    const music = document.getElementById('intro-music');
    
    // Play music
    music.volume = 0.5;
    music.play().catch(e => console.log("Audio play blocked"));
    
    // Animate terminal before hiding
    const terminal = document.getElementById('intro-terminal');
    const messages = [
        "ESTABLISHING NEURAL LINK...",
        "ACCESSING ENCRYPTED POKEDEX DATA...",
        "DECRYPTING DNA SEQUENCES...",
        "SYSTEM ONLINE. WELCOME, TRAINER."
    ];
    
    let i = 0;
    const interval = setInterval(() => {
        terminal.innerText = messages[i++];
        if(i >= messages.length) {
            clearInterval(interval);
            setTimeout(() => {
                overlay.classList.add('hidden');
                document.body.classList.remove('intro-active');
            }, 500);
        }
    }, 400);
});

document.getElementById('modal-overlay').addEventListener('click', e => {
    if(e.target === document.getElementById('modal-overlay')) closeDetails();
});

document.getElementById('modal-close').addEventListener('click', closeDetails);

document.getElementById('search').addEventListener('input', e => {
    searchQuery = e.target.value.toLowerCase();
    applyFilters();
});

document.getElementById('gen-select').addEventListener('change', e => {
    genFilter = e.target.value;
    applyFilters();
});

document.getElementById('type-filters').addEventListener('click', e => {
    const btn = e.target.closest('[data-type]');
    if (!btn) return;
    activeType = btn.dataset.type;
    document.querySelectorAll('.filter-types .filter-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    applyFilters();
});

document.getElementById('sort-btn').addEventListener('click', () => {
    sortMode = sortMode === 'id' ? 'name' : 'id';
    document.getElementById('sort-btn').textContent = sortMode === 'id' ? 'SORT: ID ↑' : 'SORT: A–Z';
    applyFilters();
});

/* ── Audio ── */
function playSound(type) {
    const sounds = {
        'click': 'https://www.soundjay.com/buttons/button-16.mp3',
        'hover': 'https://www.soundjay.com/buttons/button-37.mp3'
    };
    const audio = new Audio(sounds[type]);
    audio.volume = 0.2;
    audio.play().catch(() => {});
}

/* ── Init ── */
// fetchPokemonList(); // Moved into intro listener or kept here? 
// Let's keep it here but with skeletons.
fetchPokemonList();
