document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements
    const dropZone = document.getElementById('uploadSection');
    const fileInput = document.getElementById('fileInput');
    const browseBtn = document.getElementById('browseBtn');
    const dropContent = document.getElementById('dropContent');
    const fileDetails = document.getElementById('fileDetails');
    const fileNameEl = document.getElementById('fileName');
    const fileSizeEl = document.getElementById('fileSize');
    const removeBtn = document.getElementById('removeBtn');

    const apiSection = document.getElementById('apiSection');
    const geminiKeyInput = document.getElementById('geminiKey');

    const optionsSection = document.getElementById('optionsSection');
    const bookCategory = document.getElementById('bookCategory');
    const startTranslateBtn = document.getElementById('startTranslateBtn');

    const progressSection = document.getElementById('progressSection');
    const progressBar = document.getElementById('progressBar');
    const progressTitle = document.getElementById('progressTitle');

    const resultSection = document.getElementById('resultSection');
    const downloadBtn = document.getElementById('downloadBtn');
    const startOverBtn = document.getElementById('startOverBtn');

    let currentFile = null;
    let finalDownloadUrl = null;

    // --- Upload Handlers ---
    browseBtn.addEventListener('click', () => fileInput.click());

    fileInput.addEventListener('change', function () {
        handleFiles(this.files);
    });

    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
        dropZone.addEventListener(eventName, e => {
            e.preventDefault();
            e.stopPropagation();
        });
    });

    dropZone.addEventListener('drop', e => {
        handleFiles(e.dataTransfer.files);
    });

    function handleFiles(files) {
        if (files.length > 0) {
            const file = files[0];
            if (file.type !== 'application/pdf') {
                alert('कृपया फाईल PDF फॉरमॅटमध्येच असावी. (PDF only)');
                return;
            }
            currentFile = file;
            fileNameEl.textContent = file.name;
            fileSizeEl.textContent = (file.size / (1024 * 1024)).toFixed(2) + ' MB';

            dropContent.classList.add('hidden');
            fileDetails.classList.remove('hidden');
            optionsSection.classList.remove('hidden');
        }
    }

    removeBtn.addEventListener('click', () => {
        currentFile = null;
        fileDetails.classList.add('hidden');
        dropContent.classList.remove('hidden');
        optionsSection.classList.add('hidden');
        fileInput.value = '';
    });

    // --- Process Logic ---
    startTranslateBtn.addEventListener('click', async () => {
        if (!currentFile) return;

        // UI Transition
        apiSection.classList.add('hidden');
        dropZone.classList.add('hidden');
        optionsSection.classList.add('hidden');
        progressSection.classList.remove('hidden');

        const formData = new FormData();
        formData.append('file', currentFile);
        formData.append('category', bookCategory.value);

        const apiKey = geminiKeyInput.value.trim();

        updateStep(1, 'active', 'Extracting exact layout & text...');
        progressBar.style.width = '20%';

        try {
            // Simulated progress for UX while backend works
            let progress = 20;
            const interval = setInterval(() => {
                if (progress < 90) {
                    progress += 2;
                    progressBar.style.width = progress + '%';
                    if (progress === 40) {
                        updateStep(1, 'done', 'Layout & Text Extracted');
                        updateStep(2, 'active', 'AI Literary Translation...');
                        progressTitle.textContent = 'Translating into Literary Marathi...';
                    }
                    if (progress === 70) {
                        updateStep(2, 'done', 'AI Translation Complete');
                        updateStep(3, 'active', 'Finalizing PDF Layout...');
                        progressTitle.textContent = 'Generating Premium PDF...';
                    }
                }
            }, 2000);

            const response = await fetch('/api/translate', {
                method: 'POST',
                body: formData,
                headers: apiKey ? { 'x-api-key': apiKey } : {}
            });

            clearInterval(interval);
            const result = await response.json();

            if (result.success) {
                progressBar.style.width = '100%';
                updateStep(3, 'done', 'Marathi Book Ready!');
                finalDownloadUrl = result.download_url;

                setTimeout(() => {
                    progressSection.classList.add('hidden');
                    resultSection.classList.remove('hidden');
                }, 800);
            } else {
                throw new Error(result.error || 'Server Error');
            }

        } catch (error) {
            alert('Error: ' + error.message);
            resetUI();
        }
    });

    function updateStep(stepNum, status, text) {
        const step = document.getElementById(`step${stepNum}`);
        if (!step) return;
        step.className = `step ${status}`;
        const icon = step.querySelector('.step-icon');
        const txt = step.querySelector('.step-text');

        txt.textContent = text;
        if (status === 'active') icon.innerHTML = '<i class="ph ph-circle-notch spin"></i>';
        if (status === 'done') icon.innerHTML = '<i class="ph-fill ph-check-circle"></i>';
    }

    downloadBtn.addEventListener('click', () => {
        if (finalDownloadUrl) window.location.href = finalDownloadUrl;
    });

    function resetUI() {
        progressSection.classList.add('hidden');
        resultSection.classList.add('hidden');
        apiSection.classList.remove('hidden');
        dropZone.classList.remove('hidden');
        optionsSection.classList.add('hidden');
        dropContent.classList.remove('hidden');
        fileDetails.classList.add('hidden');
        currentFile = null;
        fileInput.value = '';
        progressBar.style.width = '0%';
    }

    startOverBtn.addEventListener('click', resetUI);
});
