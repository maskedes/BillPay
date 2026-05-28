#!/bin/bash
# Quick Start: Video Processing System

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${YELLOW}=== Video Processing System - Quick Start ===${NC}\n"

# Check required environment variables
echo -e "${YELLOW}Checking environment variables...${NC}"
if [ -z "$SUPABASE_SERVICE_ROLE_KEY" ]; then
  echo -e "${RED}ERROR: SUPABASE_SERVICE_ROLE_KEY not set${NC}"
  exit 1
fi

if [ -z "$SERVER_BASE_URL" ]; then
  echo -e "${YELLOW}WARNING: SERVER_BASE_URL not set, using default${NC}"
  SERVER_BASE_URL="https://billpay.vercel.app"
fi

echo -e "${GREEN}✓ Environment variables OK${NC}\n"

# Function: Queue a video
queue_video() {
  local video_url=$1
  echo -e "${YELLOW}Queueing video: $video_url${NC}"
  
  curl -s -X POST "$SERVER_BASE_URL/api/reprocess_enqueue" \
    -H "Authorization: Bearer $SUPABASE_SERVICE_KEY" \
    -H "Content-Type: application/json" \
    -d "{
      \"sourceUrl\": \"$video_url\",
      \"attachEndVideo\": true,
      \"replaceOriginal\": true
    }" | jq .
  
  echo -e "${GREEN}✓ Video queued${NC}\n"
}

# Function: Process queued jobs
process_jobs() {
  local batch_size=${1:-5}
  local concurrency=${2:-2}
  
  echo -e "${YELLOW}Processing jobs (batch: $batch_size, concurrency: $concurrency)${NC}"
  
  curl -s -X POST "$SERVER_BASE_URL/api/reprocess_worker" \
    -H "Authorization: Bearer $SUPABASE_SERVICE_KEY" \
    -H "Content-Type: application/json" \
    -d "{
      \"batchSize\": $batch_size,
      \"concurrency\": $concurrency
    }" | jq .
  
  echo -e "${GREEN}✓ Worker processing complete${NC}\n"
}

# Function: Check job status
check_status() {
  local query=${1:-""}
  
  if [ -z "$query" ]; then
    echo -e "${YELLOW}Getting job statistics...${NC}"
    curl -s -X GET "$SERVER_BASE_URL/api/reprocess_monitor" \
      -H "Authorization: Bearer $SUPABASE_SERVICE_KEY" | jq '.stats'
  else
    echo -e "${YELLOW}Checking jobs with query: $query${NC}"
    curl -s -X GET "$SERVER_BASE_URL/api/reprocess_monitor?$query" \
      -H "Authorization: Bearer $SUPABASE_SERVICE_KEY" | jq .
  fi
  
  echo ""
}

# Function: Find and trigger unprocessed videos
trigger_discovery() {
  local mode=${1:-"worker"}
  local batch_size=${2:-5}
  
  echo -e "${YELLOW}Discovering unprocessed videos (mode: $mode, batch: $batch_size)${NC}"
  
  curl -s -X POST "$SERVER_BASE_URL/api/reprocess_trigger" \
    -H "Authorization: Bearer $SUPABASE_SERVICE_KEY" \
    -H "Content-Type: application/json" \
    -d "{
      \"mode\": \"$mode\",
      \"batchSize\": $batch_size,
      \"concurrency\": 2
    }" | jq .
  
  echo -e "${GREEN}✓ Discovery complete${NC}\n"
}

# Main menu
show_menu() {
  echo -e "${YELLOW}Choose an action:${NC}"
  echo "1) Queue a single video"
  echo "2) Process queued jobs"
  echo "3) Check job status"
  echo "4) Discover & process unprocessed videos"
  echo "5) Get detailed job stats"
  echo "6) Exit"
  echo ""
  read -p "Enter choice [1-6]: " choice
}

# Interactive mode (if run without arguments)
if [ $# -eq 0 ]; then
  while true; do
    show_menu
    
    case $choice in
      1)
        read -p "Enter video URL: " video_url
        queue_video "$video_url"
        ;;
      2)
        read -p "Batch size [5]: " batch_size
        read -p "Concurrency [2]: " concurrency
        batch_size=${batch_size:-5}
        concurrency=${concurrency:-2}
        process_jobs "$batch_size" "$concurrency"
        ;;
      3)
        read -p "Enter query (e.g., 'status=pending', or leave blank for stats): " query
        check_status "$query"
        ;;
      4)
        read -p "Mode [worker/enqueue/inline]: " mode
        read -p "Batch size [5]: " batch_size
        mode=${mode:-worker}
        batch_size=${batch_size:-5}
        trigger_discovery "$mode" "$batch_size"
        ;;
      5)
        echo -e "${YELLOW}Job Statistics:${NC}"
        check_status ""
        ;;
      6)
        echo -e "${GREEN}Goodbye!${NC}"
        exit 0
        ;;
      *)
        echo -e "${RED}Invalid option${NC}"
        ;;
    esac
  done
else
  # Command-line mode
  case "$1" in
    queue)
      queue_video "$2"
      ;;
    process)
      process_jobs "${2:-5}" "${3:-2}"
      ;;
    status)
      check_status "$2"
      ;;
    trigger)
      trigger_discovery "${2:-worker}" "${3:-5}"
      ;;
    stats)
      check_status ""
      ;;
    *)
      echo -e "${RED}Unknown command: $1${NC}"
      echo "Usage: $0 [queue|process|status|trigger|stats]"
      exit 1
      ;;
  esac
fi
