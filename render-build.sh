#!/usr/bin/env bash
# Exit on error
set -o errexit

echo "Build Step 1: Installing Node dependencies..."
npm install

echo "Build Step 2: Building React Frontend..."
npm run build

echo "Build Step 3: Installing Python dependencies..."
pip install -r backend/requirements.txt

echo "Build Complete!"
