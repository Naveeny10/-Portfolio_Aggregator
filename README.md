# Multi-Source Financial Portfolio Aggregator

A full-stack application that integrates, deduplicates, and visualizes financial data from three different sources (Order Data, MF Central, and Account Aggregator).

## Features
- **Data Ingestion & Normalization**: Reads diverse JSON structures and normalizes them into a unified schema.
- **Robust Deduplication Engine**: Merges duplicate holdings and transactions using Account Aggregator as the source of truth, but enriches with MF Central details.
- **Net Worth Calculation**: Computes accurate Net Worth across Deposits, Equities, and Mutual Funds.
- **Interactive Dashboard**: A dynamic React-based UI with dark theme, smooth micro-animations, and structured data tables.
- **Dedup Transparency Report**: Proves data integrity by displaying exactly which overlapping records were merged.

## Technologies Used
- **Backend**: Node.js + Express
- **Frontend**: React (Vite) + Vanilla CSS (Custom Design System)
- **Deployment**: Docker & Docker Compose

## Getting Started

### Prerequisites
- Node.js 18+ (for local development)
- Docker & Docker Compose (for containerized deployment)

### Running Locally (Without Docker)

1. **Backend**:
   ```bash
   cd backend
   npm install
   npm run dev
   ```
   *The backend runs on http://localhost:5000 and serves the REST API.*

2. **Frontend**:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
   *The frontend runs on http://localhost:3000.*

### Running with Docker

From the root directory, run:
```bash
docker-compose up --build
```
- Access the application at **http://localhost:3000**
- The backend API will be available at **http://localhost:5000/api**

## Deduplication Logic
- **Holdings**: Matched using `ISIN`. If the same scheme exists in both MF Central and Account Aggregator, the records are merged.
- **Transactions**: Matched using `(ISIN, Transaction Date, Units)`.

