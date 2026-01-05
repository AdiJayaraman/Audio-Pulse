// --- GLOBAL VARIABLES ---
let scene, camera, renderer, sphere, controls, stars;
let audioContext, analyser, dataArray;
const audioObj = document.getElementById('audio');

// --- 1. INITIALIZATION (The 3D World) ---
function init() {
    // A. Create the Scene
    scene = new THREE.Scene();
    // Add some fog for depth
    scene.fog = new THREE.FogExp2(0x000000, 0.02);

    // B. Create the Camera
    camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.z = 5;

    // C. Create the Renderer
    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(window.devicePixelRatio); // Sharper on high-res screens
    document.body.appendChild(renderer.domElement);

    // D. The Main Object (Sphere)
    const geometry = new THREE.IcosahedronGeometry(2, 4); // Radius 2, High Detail (4)
    const material = new THREE.MeshBasicMaterial({ 
        color: 0x00ffcc, 
        wireframe: true 
    });
    sphere = new THREE.Mesh(geometry, material);
    scene.add(sphere);

    // E. Add Background Stars
    addStars();

    // F. Handle Window Resize
    window.addEventListener('resize', () => {
        renderer.setSize(window.innerWidth, window.innerHeight);
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
    });

    // G. Setup Mouse Controls (Must be AFTER renderer is defined)
    controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;

    // Start the Animation Loop
    animate();
}

// --- 2. AUDIO MODES ---

// Mode A: File Upload
function setupAudio(file) {
    if (!audioContext) {
        audioContext = new (window.AudioContext || window.webkitAudioContext)();
    }
    
    // Create Analyser
    analyser = audioContext.createAnalyser();
    analyser.fftSize = 256;
    
    // Connect Source -> Analyser -> Speakers
    const source = audioContext.createMediaElementSource(audioObj);
    source.connect(analyser);
    analyser.connect(audioContext.destination);

    // Buffer Setup
    const bufferLength = analyser.frequencyBinCount;
    dataArray = new Uint8Array(bufferLength);

    // Play Audio
    audioObj.src = URL.createObjectURL(file);
    audioObj.play();
    
    // UI Cleanup
    document.getElementById('overlay').style.display = 'none';
    
    // Resume if suspended
    if (audioContext.state === 'suspended') {
        audioContext.resume();
    }
}

// Mode B: Microphone Input
async function setupMic() {
    try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        
        if (!audioContext) {
            audioContext = new (window.AudioContext || window.webkitAudioContext)();
        }

        // Create Source from Stream
        const source = audioContext.createMediaStreamSource(stream);
        
        // Create Analyser
        analyser = audioContext.createAnalyser();
        analyser.fftSize = 256;
        
        // Connect Source -> Analyser ONLY (No speakers to avoid feedback)
        source.connect(analyser);

        const bufferLength = analyser.frequencyBinCount;
        dataArray = new Uint8Array(bufferLength);

        // UI Cleanup
        document.getElementById('overlay').style.display = 'none';

        if (audioContext.state === 'suspended') {
            await audioContext.resume();
        }

    } catch (err) {
        console.error('Microphone Error:', err);
        alert('Microphone access denied or not available.');
    }
}

// --- 3. ANIMATION LOOP ---
function animate() {
    requestAnimationFrame(animate);

    // Update Controls
    if (controls) controls.update();

    // Audio Logic
    if (analyser) {
        analyser.getByteFrequencyData(dataArray);

        // Calculate Bass (Lower frequencies)
        let lowerHalfArray = dataArray.slice(0, (dataArray.length / 2) - 1); 
        let lowerMax = lowerHalfArray.reduce((a, b) => a + b) / lowerHalfArray.length;

        // Calculate Treble (Upper frequencies)
        let upperHalfArray = dataArray.slice((dataArray.length / 2), dataArray.length - 1);
        let upperAvg = upperHalfArray.reduce((a, b) => a + b) / upperHalfArray.length;

        // Update Sphere Shape
        updateGeometry(lowerMax, upperAvg);

        // Update Color (Bass = Blue/Purple, Treble = Cyan/White)
        sphere.material.color.setHSL(0.5 + (lowerMax / 500), 1, 0.5);
        
        // Bonus: Rotate stars slowly
        if(stars) stars.rotation.y += 0.0005;
    }

    // Default Rotation
    sphere.rotation.x += 0.002;
    sphere.rotation.y += 0.002;

    renderer.render(scene, camera);
}

// --- 4. HELPER FUNCTIONS ---

// Distort the Sphere (The Organic Effect)
function updateGeometry(bass, treble) {
    const geometry = sphere.geometry;
    const positionAttribute = geometry.getAttribute('position');
    const vertex = new THREE.Vector3();
    const time = performance.now() * 0.003; 

    for (let i = 0; i < positionAttribute.count; i++) {
        vertex.fromBufferAttribute(positionAttribute, i);
        vertex.normalize(); 

        // The Wave Algorithm
        let distance = 2 + 
            Math.sin(vertex.x * 10 + time) * (bass / 50) + 
            Math.cos(vertex.y * 10 + time) * (treble / 50);

        vertex.multiplyScalar(distance);
        positionAttribute.setXYZ(i, vertex.x, vertex.y, vertex.z);
    }

    sphere.geometry.attributes.position.needsUpdate = true;
    sphere.geometry.computeVertexNormals(); 
}

// Create Starfield Background
function addStars() {
    const starGeometry = new THREE.BufferGeometry();
    const starMaterial = new THREE.PointsMaterial({ color: 0xffffff, size: 0.1 });

    const starVertices = [];
    for (let i = 0; i < 2000; i++) {
        const x = (Math.random() - 0.5) * 200;
        const y = (Math.random() - 0.5) * 200;
        const z = (Math.random() - 0.5) * 200;
        starVertices.push(x, y, z);
    }

    starGeometry.setAttribute('position', new THREE.Float32BufferAttribute(starVertices, 3));
    stars = new THREE.Points(starGeometry, starMaterial);
    scene.add(stars);
}

// --- 5. EVENT LISTENERS ---

// File Upload Listener
document.getElementById('start-btn').addEventListener('click', () => {
    const fileInput = document.getElementById('audio-upload');
    if (fileInput.files.length > 0) {
        setupAudio(fileInput.files[0]);
    } else {
        alert("Please upload a song first!");
    }
});

// Microphone Listener
document.getElementById('mic-btn').addEventListener('click', () => {
    setupMic();
});

// Run Init
init();