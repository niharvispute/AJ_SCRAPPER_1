# 1. Base Image: Start with a slim Python image for small size
FROM python:3.11-slim

# Install system dependencies required for building complex Python packages (like cryptography, pandas, motor)
# This uses apt-get (Debian/Ubuntu Linux commands)
RUN apt-get update && \
    apt-get install -y --no-install-recommends \
    build-essential \
    libffi-dev \
    libssl-dev \
    && rm -rf /var/lib/apt/lists/*

# Set environment variable to ensure Python output is unbuffered (good for logs)
ENV PYTHONUNBUFFERED True

# Set the working directory inside the container
WORKDIR /app

# 2. Install Dependencies (Leverages Caching)
# Copy the requirements file first
COPY requirements.txt .

# Install all Python dependencies.
RUN pip install --no-cache-dir -r requirements.txt

# 3. Copy Application Code
# Copy the rest of your backend files (server.py, etc.) into the container
COPY . .

# 4. Startup Command (Runs the FastAPI Server)
# CMD [server:app] tells Uvicorn to run the 'app' instance from 'server.py'.
CMD ["uvicorn", "server:app", "--host", "0.0.0.0", "--port", "8080"]