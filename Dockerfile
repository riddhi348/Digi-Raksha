FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY backend.py .
COPY frontend ./frontend
ENV DIGIRAKSHA_HOST=0.0.0.0 DIGIRAKSHA_PORT=8000 DIGIRAKSHA_DATA_DIR=/data
VOLUME /data
EXPOSE 8000
CMD ["python", "backend.py"]
