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
- **HTTPS Security:** Secure browser communication using Caddy and automatically managed TLS certificates.

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, Vite |
| Web Server | Nginx |
| Reverse Proxy / HTTPS | Caddy |
| Backend | Python, FastAPI |
| Database | PostgreSQL 16 |
| ORM | SQLAlchemy |
| Authentication | JWT |
| Containerisation | Docker, Docker Compose |
| Cloud Hosting | AWS EC2 |
| Operating System | Ubuntu Server |
| Domain / DNS | Cloudflare |

## Architecture

The application uses a containerised architecture hosted on a single AWS EC2 instance.

```text
                 User Browser
                      |
               HTTPS (443)
                      |
                      v
                  Caddy
            (Reverse Proxy / TLS)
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

1. **Caddy Container**
   - Acts as the public entry point.
   - Handles HTTPS and TLS certificate management.
   - Automatically redirects HTTP traffic to HTTPS.
   - Reverse proxies requests to the frontend container.

2. **Frontend Container**
   - React application built using Vite.
   - Nginx serves the production frontend.
   - Proxies API requests to the backend.

3. **Backend Container**
   - FastAPI exposes REST endpoints.
   - Handles authentication and business logic.
   - Uses SQLAlchemy for database operations.

4. **Database Container**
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
├── Caddyfile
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

For local development, access the application through the local frontend port configured in your Docker Compose setup.

### 5. Stop the application

```bash
docker compose down
```

The PostgreSQL named volume is retained when containers are stopped or removed normally.

**Warning:** Avoid `docker compose down -v` unless you intentionally want to delete the database volume.

## AWS Deployment

The application is deployed on an AWS EC2 instance running Ubuntu.

Deployment steps:

1. Provision an EC2 instance.
2. Install Docker and Docker Compose.
3. Allocate and associate an AWS Elastic IP for a static public IPv4 address.
4. Transfer application files to EC2 using SSH.
5. Configure production environment variables.
6. Configure Docker Compose services.
7. Configure Cloudflare DNS to point `ghar-kharch.com` to the Elastic IP.
8. Deploy Caddy as the reverse proxy and HTTPS entry point.
9. Build and launch containers.

### Domain and HTTPS Configuration

- Domain: `ghar-kharch.com`
- DNS management: Cloudflare.
- Reverse proxy: Caddy.
- TLS certificates: Automatically provisioned and renewed by Caddy.
- HTTP traffic on port 80 is redirected to HTTPS on port 443.
- Application access: `https://ghar-kharch.com`

### AWS Security Group Configuration

| Protocol | Port | Source | Purpose |
|---|---|---|---|
| SSH | 22 | My IP (/32) | Remote server administration |
| HTTP | 80 | 0.0.0.0/0 | HTTP access and certificate validation |
| HTTPS | 443 | 0.0.0.0/0 | Secure application access |

HTTP and HTTPS are publicly reachable at the network level. Application-level IP restrictions can be enforced through Caddy.

PostgreSQL (5432) and FastAPI (8000) are not exposed through public Docker port mappings. They communicate internally through the Docker network.

### Security Considerations

- Database port 5432 is not publicly exposed.
- Backend port 8000 is not publicly exposed.
- Application secrets are maintained in `.env`.
- SSH access is restricted to trusted IP addresses.
- HTTPS encrypts communication between the browser and server.
- Caddy manages TLS certificates and renewal.

## Data Persistence

PostgreSQL uses a Docker named volume:

```yaml
volumes:
  postgres_data:
```

This ensures database records survive normal container restarts and recreation.

For long-term reliability, regular database backups are recommended.

## Future Improvements

- Automated database backups.
- Application monitoring and logging.
- Financial summaries and visual analytics.
- Budget alerts and spending insights.
- Improved cloud infrastructure and deployment automation.

---

**Project:** Family Finance Tracker  
**Architecture:** React + FastAPI + PostgreSQL  
**Deployment:** AWS EC2 + Docker Compose + Caddy  
**Domain:** ghar-kharch.com  
**Purpose:** A private, self-hosted family financial management platform.