import os
import uuid
import asyncio
import urllib.request
import google.generativeai as genai
from fastapi import FastAPI, File, UploadFile, Header
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
import fitz  # PyMuPDF
from deep_translator import GoogleTranslator
from reportlab.pdfgen import canvas
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfbase import pdfmetrics
from reportlab.lib.pagesizes import A4

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Setup directories
FONT_DIR = "fonts"
UPLOAD_DIR = "uploads"
OUTPUT_DIR = "outputs"
os.makedirs(FONT_DIR, exist_ok=True)
os.makedirs(UPLOAD_DIR, exist_ok=True)
os.makedirs(OUTPUT_DIR, exist_ok=True)

import ssl
# Disable SSL verification for font download if needed
ssl._create_default_https_context = ssl._create_unverified_context

# Download Marathi font for PDF generation
font_path = os.path.join(FONT_DIR, "Mukta-Regular.ttf")
if not os.path.exists(font_path):
    print("Downloading Marathi Font...")
    url = "https://github.com/google/fonts/raw/main/ofl/mukta/Mukta-Regular.ttf"
    urllib.request.urlretrieve(url, font_path)

# Register Font
pdfmetrics.registerFont(TTFont('Mukta', font_path))

async def translate_literary(text, api_key=None, category="fiction"):
    if not api_key:
        api_key = os.getenv("GEMINI_API_KEY")
    
    if not api_key:
        # Fallback to literal translation
        return GoogleTranslator(source='en', target='mr').translate(text)

    try:
        genai.configure(api_key=api_key)
        model = genai.GenerativeModel('gemini-1.5-flash')
        
        prompt = f"""
        Translate the following English text into professional, literary, and fluent Marathi.
        Book Category: {category}
        
        Instructions:
        1. Do NOT do a word-for-word translation. 
        2. Ensure the Marathi flow is natural and sounds like a book published in Maharashtra.
        3. Use appropriate literary vocabulary and sentence structure.
        4. Preserve the emotional tone and context.
        5. Keep any names or technical terms as is if appropriate.
        
        Text to translate:
        {text}
        """
        
        response = await asyncio.to_thread(model.generate_content, prompt)
        return response.text.strip()
    except Exception as e:
        print(f"Gemini API Error: {e}")
        return GoogleTranslator(source='en', target='mr').translate(text)

def wrap_text(text, target_width, font_name, font_size):
    if not text: return []
    words = text.split()
    lines = []
    current_line = []
    
    for word in words:
        current_line.append(word)
        width = pdfmetrics.stringWidth(' '.join(current_line), font_name, font_size)
        if width > target_width:
            current_line.pop()
            lines.append(' '.join(current_line))
            current_line = [word]
    if current_line:
        lines.append(' '.join(current_line))
    return lines

@app.post("/api/translate")
async def translate_pdf(
    file: UploadFile = File(...), 
    category: str = "fiction",
    x_api_key: str = Header(None)
):
    try:
        input_id = str(uuid.uuid4())
        input_pdf_path = os.path.join(UPLOAD_DIR, f"{input_id}.pdf")
        output_pdf_path = os.path.join(OUTPUT_DIR, f"{input_id}_translated.pdf")
        
        with open(input_pdf_path, "wb") as f:
            f.write(await file.read())

        doc = fitz.open(input_pdf_path)
        c = canvas.Canvas(output_pdf_path, pagesize=A4)
        width, height = A4
        margin = 55
        max_width = width - 2 * margin
        
        c.setFont('Mukta', 12)
        y_pos = height - margin

        for page in doc:
            text = page.get_text("text")
            if not text.strip():
                c.showPage()
                continue
            
            # Simple paragraph split
            paragraphs = [p.strip() for p in text.split('\n\n') if p.strip()]
            
            for p in paragraphs:
                translated_p = await translate_literary(p, x_api_key, category)
                lines = wrap_text(translated_p, max_width, 'Mukta', 12)
                
                for line in lines:
                    c.drawString(margin, y_pos, line)
                    y_pos -= 20
                    if y_pos < margin:
                        c.showPage()
                        c.setFont('Mukta', 12)
                        y_pos = height - margin
                y_pos -= 10 # paragraph gap

            c.showPage()
            c.setFont('Mukta', 12)
            y_pos = height - margin

        c.save()
        doc.close()
        
        return {"success": True, "download_url": f"/api/download/{input_id}_translated.pdf"}

    except Exception as e:
        return JSONResponse(status_code=500, content={"success": False, "error": str(e)})

@app.get("/api/download/{filename}")
async def download_pdf(filename: str):
    file_path = os.path.join(OUTPUT_DIR, filename)
    if os.path.exists(file_path):
        return FileResponse(file_path, media_type='application/pdf', filename=f"Marathi_{filename}")
    return JSONResponse(status_code=404, content={"success": False, "error": "Not Found"})

app.mount("/", StaticFiles(directory=".", html=True), name="static")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
