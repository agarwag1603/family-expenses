# Family Finance Tracker

A self-hosted family finance management application built to track household expenses, investments and financial limits in one centralised platform.

The application provides a shared financial workspace for two users, backed by a REST API and PostgreSQL database, and deployed on AWS using Docker.

## Key Features

- **Expense Management:** Record and manage household expenses.
- **Investment Tracking:** Maintain an overview of family investments.
- **Financial Limits:** Track financial limits and monitor spending.
- **Shared Access:** Authentication for two family users.
- **Centralised Database:** Persistent PostgreSQL storage.
- **Self-hosted:** Full control over application infrastructure and financial data.

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, Vite |
| Web Server | Nginx |
| Backend | Python, FastAPI |
| Database | PostgreSQL 16 |
| ORM | SQLAlchemy |
| Authentication | JWT |
| Containerisation | Docker, Docker Compose |
| Cloud Hosting | AWS EC2 |
| Operating System | Ubuntu Server |

## Architecture

The application uses a containerised three-service architecture hosted on a single AWS EC2 instance.

```text
                 User Browser
                      |
                      v
               Nginx / React
                 (Web Layer)
                      |
                 /api requests
                      |
                      v
                FastAPI
                 (API Layer)
                      |
                      v
                PostgreSQL
                 (Database)
```

### Application Services

1. **Frontend Container**
   - React application built using Vite.
   - Nginx serves the production frontend.
   - Proxies API requests to the backend.

2. **Backend Container**
   - FastAPI exposes REST endpoints.
   - Handles authentication and business logic.
   - Uses SQLAlchemy for database operations.

3. **Database Container**
   - PostgreSQL stores application data.
   - Docker named volume provides persistent database storage.
   - Database is accessible internally through the Docker network.

## Project Structure

```text
family-finance-react/
│
├── backend/
│   ├── main.py
│   ├── requirements.txt
│   └── Dockerfile
│
├── frontend/
│   ├── src/
│   ├── Dockerfile
│   └── nginx.conf
│
├── docker-compose.yml
├── .env
└── README.md
```

## Running Locally

### Prerequisites

- Docker
- Docker Compose

### 1. Clone the repository

```bash
git clone <repository-url>
cd family-finance-react
```

### 2. Configure environment variables

Create a `.env` file in the project root.

```env
POSTGRES_USER=expenseuser
POSTGRES_PASSWORD=your_secure_password
POSTGRES_DB=expenses

DATABASE_URL=postgresql+psycopg://expenseuser:your_secure_password@db:5432/expenses

JWT_SECRET=your_long_random_secret

USER1_PASSWORD=your_user1_password
USER2_PASSWORD=your_user2_password
```

Use unique, strong passwords and keep `.env` out of version control.

### 3. Build and start the application

```bash
docker compose up -d --build
```

### 4. Access the application

Open:

```text
http://localhost
```

If your local Compose configuration maps port 8080 instead, use `http://localhost:8080`.

### 5. Stop the application

```bash
docker compose down
```

The PostgreSQL named volume is retained when containers are stopped or removed normally.

**Warning:** Avoid `docker compose down -v` unless you intentionally want to delete the database volume.

## AWS Deployment

The application was deployed on an AWS EC2 instance running Ubuntu.

Deployment steps:

1. Provision an EC2 instance.
2. Install Docker and Docker Compose.
3. Transfer application files to EC2 using SSH.
4. Configure production environment variables.
5. Configure Docker Compose services.
6. Build and launch containers.
7. Configure AWS Security Group inbound rules for HTTP 80 and HTTPS 443.
8. Assign the static IP address.

The application is accessed through the EC2 public IP.

### Security Considerations

- Database port 5432 is not publicly exposed.
- Backend port 8000 is not publicly exposed.
- Application secrets are maintained in `.env`.
- SSH access should be restricted to trusted IP addresses.
- HTTPS should be configured before entering real financial information.

## Data Persistence

PostgreSQL uses a Docker named volume:

```yaml
volumes:
  postgres_data:
```

This ensures database records survive normal container restarts and recreation.

For long-term reliability, regular database backups are recommended.

## Future Improvements

- HTTPS using a domain and Let's Encrypt.
- Automated database backups.
- Application monitoring and logging.
- Financial summaries and visual analytics.
- Budget alerts and spending insights.
- Improved cloud infrastructure and deployment automation.

---

**Project:** Family Finance Tracker  
**Architecture:** React + FastAPI + PostgreSQL  
**Deployment:** AWS EC2 + Docker Compose  
**Purpose:** A private, self-hosted family financial management platform.