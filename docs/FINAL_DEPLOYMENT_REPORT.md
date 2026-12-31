# JANA SEVA 3.0 / GURU V3 — Final Deployment Report

- **Repository**: `https://github.com/SohamShirpuram/Guru.git` (`guru` remote, branch `feature/authentication-layer`)
- **Backend Host**: Render (`https://guru-qyaw.onrender.com`, 512 MiB free tier)
- **Frontend Host**: Netlify (`https://nanded-muncipal-corp.netlify.app`)
- **AI Space**: Hugging Face Spaces (`https://vidhit10-guru-jana-seva-api.hf.space`)

## Required Render Environment Variables
```text
GURU_AI_URL=https://vidhit10-guru-jana-seva-api.hf.space
GURU_AI_API_NAME=/predict
HF_TOKEN=<required for ZeroGPU quota>
GURU_AI_ENABLED=false   (set to true only after live HF_TOKEN verification)
SEARCH_VECTOR_ENABLED=false
DOCUMENT_UPLOAD_ENABLED=false
CLAMAV_ENABLED=false
```

## Deployment Status
- Local verification (`mvn clean verify`, `npm run build`, `docker build`) completed.
- **Remote push & Render/Netlify redeployment paused** pending `HF_TOKEN` to complete live multilingual Space verification before setting `GURU_AI_ENABLED=true`.
