FROM python:3.12-slim
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1
WORKDIR /app
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt && useradd -m -u 10001 lab
COPY server/ server/
COPY assets/ assets/
COPY index.html mark.svg ./
USER lab
EXPOSE 8000
CMD ["uvicorn","server.app:create_app","--factory","--host","0.0.0.0","--port","8000","--workers","1"]
