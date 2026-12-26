// Variables globales
let isPlaying = false;
let player = null;
let playerReady = false;
let enableMusic = false;

// Entrada animada (sobre.js): el mismo toque que abre el sobre arranca la
// música. playVideo() se llama dentro del toque, que es lo que exige iPhone;
// por eso el player se precarga desde el inicio.
function initializeEntrada() {
    const intro = document.getElementById('introVideo');
    if (!intro) return;
    intro.addEventListener('sobre:abre', () => {
        enableMusic = true;
        if (playerReady && player) {
            player.unMute();
            player.setVolume(100);
            player.playVideo();
            isPlaying = true;
            updateMusicIcon();
            // En iPhone a veces el primer playVideo() no arranca: se reintenta una vez.
            setTimeout(() => {
                if (player && typeof player.getPlayerState === 'function' && player.getPlayerState() !== 1) {
                    player.unMute();
                    player.playVideo();
                }
            }, 300);
        }
        // Si el player aún no está listo (conexión lenta), onPlayerReady lo reproduce.
    });
    intro.addEventListener('sobre:fin', () => {
        intro.remove();
        document.documentElement.classList.remove('sobre-activa');
        const musicPlayer = document.getElementById('musicPlayer');
        if (musicPlayer) musicPlayer.style.display = 'block';
    });
}

// Inicializar cuando el DOM esté listo
document.addEventListener('DOMContentLoaded', function() {
    updateMusicIcon();
    initializeCountdown();
    iniciarFotos();
    iniciarMovimiento();
    initializeEntrada();

    // Se precarga el player de YouTube desde el inicio (no en el click) para
    // que playVideo() pueda ejecutarse de forma síncrona dentro del gesto del
    // usuario al abrir el sobre. Esto es lo que exige iOS Safari.
    loadYouTubeAPI();
});

// Cargar la API de YouTube
function loadYouTubeAPI() {
    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    document.body.appendChild(script);
    window.onYouTubeIframeAPIReady = initializeYouTubePlayer;
}

// Función llamada por la API de YouTube
function initializeYouTubePlayer() {
    if (player) return; // ya inicializado, evita crear el player dos veces

    player = new YT.Player('youtube-player', {
        height: '1',
        width: '1',
        videoId: '2kIbq2igNUo',
        playerVars: {
            autoplay: 0,
            controls: 0,
            disablekb: 1,
            fs: 0,
            loop: 1,
            modestbranding: 1,
            playsinline: 1,
            rel: 0,
            showinfo: 0,
            iv_load_policy: 3,
            playlist: '2kIbq2igNUo'
        },
        events: {
            'onReady': onPlayerReady,
            'onStateChange': onPlayerStateChange,
            'onError': onPlayerError
        }
    });
}

function onPlayerReady(event) {
    playerReady = true;
    const musicPlayer = document.getElementById('musicPlayer');
    const musicToggle = document.getElementById('musicToggle');

    if (musicToggle) {
        musicToggle.addEventListener('click', toggleMusic);
    }

    if (enableMusic && !isPlaying) {
        event.target.playVideo();
        isPlaying = true;
        updateMusicIcon();
    }
}

function onPlayerStateChange(event) {
    if (event.data === YT.PlayerState.PLAYING) {
        isPlaying = true;
    } else if (event.data === YT.PlayerState.PAUSED) {
        isPlaying = false;
    }
    updateMusicIcon();
}

function onPlayerError(event) {
    console.log('Error al cargar el video de YouTube');
    const musicPlayer = document.getElementById('musicPlayer');
    musicPlayer.style.display = 'block';
    isPlaying = false;
    updateMusicIcon();
}

function toggleMusic() {
    if (player) {
        if (isPlaying) {
            player.pauseVideo();
            isPlaying = false;
        } else {
            player.playVideo();
            isPlaying = true;
        }
        updateMusicIcon();
    }
}

function updateMusicIcon() {
    const i = document.getElementById('volumeIcon');
    if (i) i.innerHTML = '<path d="M11 5 6 9H2v6h4l5 4z" fill="currentColor"/>' + (isPlaying ? '<path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>' : '<path d="m16 9 6 6M22 9l-6 6"/>');
}

// Countdown
function initializeCountdown() {
    const targetDate = new Date(document.body.dataset.ivFecha) /* la fecha va en <body data-iv-fecha> */.getTime();
    
    function updateCountdown() {
        const now = new Date().getTime();
        const difference = targetDate - now;
        
        if (difference > 0) {
            const days = Math.floor(difference / (1000 * 60 * 60 * 24));
            const hours = Math.floor((difference % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
            const minutes = Math.floor((difference % (1000 * 60 * 60)) / (1000 * 60));
            const seconds = Math.floor((difference % (1000 * 60)) / 1000);
            
            document.getElementById('days').textContent = days.toString().padStart(2, '0');
            document.getElementById('hours').textContent = hours.toString().padStart(2, '0');
            document.getElementById('minutes').textContent = minutes.toString().padStart(2, '0');
            document.getElementById('seconds').textContent = seconds.toString().padStart(2, '0');
        } else {
            document.getElementById('days').textContent = '00';
            document.getElementById('hours').textContent = '00';
            document.getElementById('minutes').textContent = '00';
            document.getElementById('seconds').textContent = '00';
        }
    }
    
    updateCountdown();
    setInterval(updateCountdown, 1000);
}

// Carrusel: se desliza con el dedo y pasa solo cada 2.5 segundos
function iniciarFotos() {
    const car = document.getElementById('car'), pt = document.getElementById('pt'), fotos = [...car.children];
    let n = 0, espera = 0, visible = false;
    const ir = k => { const f = fotos[k]; car.scrollTo({ left: f.offsetLeft - car.offsetLeft - (car.clientWidth - f.offsetWidth) / 2, behavior: 'smooth' }); };
    fotos.forEach((f, k) => {
        const b = document.createElement('button');
        b.type = 'button'; b.setAttribute('aria-label', 'Ver foto ' + (k + 1)); b.innerHTML = '<i></i>';
        b.onclick = () => { espera = Date.now() + 5000; ir(k); };
        pt.appendChild(b);
    });
    const marca = () => {
        const c = car.scrollLeft + car.clientWidth / 2;
        n = fotos.reduce((m, f, k) => Math.abs(f.offsetLeft - car.offsetLeft + f.offsetWidth / 2 - c) < Math.abs(fotos[m].offsetLeft - car.offsetLeft + fotos[m].offsetWidth / 2 - c) ? k : m, 0);
        [...pt.children].forEach((b, k) => b.setAttribute('aria-current', k === n));
    };
    car.addEventListener('scroll', marca, { passive: true });
    ['touchstart', 'pointerdown', 'wheel', 'keydown'].forEach(e => car.addEventListener(e, () => { espera = Date.now() + 5000; }, { passive: true }));
    new IntersectionObserver(x => { visible = x[0].isIntersecting; }, { threshold: .4 }).observe(car);
    marca();
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) setInterval(() => { if (visible && Date.now() > espera && !document.documentElement.classList.contains('sobre-activa')) ir((n + 1) % fotos.length); }, 2500);
}

// Las flores se abren desde el centro, los arcos suben y la foto ancha se mueve suave al bajar
function iniciarMovimiento() {
    const calma = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!calma && 'IntersectionObserver' in window) {
        const o = new IntersectionObserver(l => l.forEach(x => { if (x.isIntersecting) { x.target.classList.add('ve'); o.unobserve(x.target); } }), { threshold: .15 });
        const piezas = document.querySelectorAll('.pg .g, .pg .ar');
        document.documentElement.classList.add('js');
        const intro = document.getElementById('introVideo');
        const mira = () => piezas.forEach(p => o.observe(p));
        if (intro) { intro.addEventListener('sobre:portada', mira, { once: true }); intro.addEventListener('sobre:fin', mira, { once: true }); } else mira();
        const mv = document.getElementById('mv');
        let pend = false;
        addEventListener('scroll', () => {
            if (pend) return; pend = true;
            requestAnimationFrame(() => { pend = false; const r = mv.parentElement.getBoundingClientRect(), t = (r.top + r.height / 2) / innerHeight - .5; if (Math.abs(t) < 1) mv.style.transform = 'translateY(' + (-t * r.height * .14).toFixed(1) + 'px)'; });
        }, { passive: true });
    }
}

// Botones "¿Cómo llegar?"
document.addEventListener('click', e => {
    const b = e.target.closest('[data-mapa]');
    if (b) window.open('https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(b.dataset.mapa), '_blank', 'noopener');
});

// Lugares del invitado (enlace personal del panel)
document.addEventListener('invitavale:listo', e => {
    if (e.detail) document.getElementById('lug').textContent = e.detail.lugares + (e.detail.lugares === 1 ? ' lugar reservado' : ' lugares reservados');
});
