"""Deterministic, offline skill taxonomy and mention extraction.

Shared by job intelligence, the AI career advisor, and learning roadmaps so
skill gaps are computed consistently. Matching uses word boundaries and alias
canonicalization (e.g. "Postgres" and "PostgreSQL" both normalize to
"PostgreSQL", "JS" -> "JavaScript" only when standalone token).
"""

from __future__ import annotations

import re

# Canonical skill name -> aliases (case-insensitive, word-boundary matched).
SKILL_ALIASES: dict[str, tuple[str, ...]] = {
    "Python": ("python",),
    "JavaScript": ("javascript", "js"),
    "TypeScript": ("typescript", "ts"),
    "Java": ("java",),
    "C++": ("c++", "cpp"),
    "C#": ("c#", "c-sharp", "csharp"),
    "C": ("c",),
    "Go": ("golang", "go"),
    "Rust": ("rust",),
    "Ruby": ("ruby",),
    "PHP": ("php",),
    "Swift": ("swift",),
    "Kotlin": ("kotlin",),
    "Scala": ("scala",),
    "R": ("r language", "r programming"),
    "MATLAB": ("matlab",),
    "SQL": ("sql",),
    "NoSQL": ("nosql",),
    "HTML": ("html", "html5"),
    "CSS": ("css", "css3"),
    "Sass": ("sass", "scss"),
    "Tailwind CSS": ("tailwind", "tailwind css", "tailwindcss"),
    "React": ("react", "react.js", "reactjs"),
    "Next.js": ("next.js", "nextjs"),
    "Vue.js": ("vue", "vue.js", "vuejs"),
    "Angular": ("angular", "angularjs"),
    "Svelte": ("svelte", "sveltekit"),
    "Redux": ("redux", "redux toolkit"),
    "Zustand": ("zustand",),
    "Vite": ("vite",),
    "Node.js": ("node.js", "nodejs", "node js"),
    "Express.js": ("express", "express.js", "expressjs"),
    "FastAPI": ("fastapi", "fast api"),
    "Django": ("django",),
    "Flask": ("flask",),
    "Spring Boot": ("spring boot", "springboot"),
    "Spring": ("spring framework", "spring mvc"),
    "Ruby on Rails": ("ruby on rails", "rails"),
    "Laravel": ("laravel",),
    ".NET": (".net", "dotnet", "asp.net"),
    "GraphQL": ("graphql",),
    "REST APIs": ("rest api", "rest apis", "restful", "restful api", "restful apis"),
    "gRPC": ("grpc",),
    "WebSockets": ("websocket", "websockets", "socket.io"),
    "PostgreSQL": ("postgresql", "postgres"),
    "MySQL": ("mysql",),
    "SQLite": ("sqlite",),
    "SQL Server": ("sql server", "mssql", "microsoft sql server"),
    "Oracle Database": ("oracle database", "oracle db"),
    "MongoDB": ("mongodb", "mongo"),
    "Redis": ("redis",),
    "Elasticsearch": ("elasticsearch", "elastic search", "elastic"),
    "Cassandra": ("cassandra",),
    "DynamoDB": ("dynamodb", "dynamo db"),
    "Snowflake": ("snowflake",),
    "BigQuery": ("bigquery", "big query"),
    "Databricks": ("databricks",),
    "Docker": ("docker",),
    "Kubernetes": ("kubernetes", "k8s"),
    "Helm": ("helm",),
    "Terraform": ("terraform",),
    "Ansible": ("ansible",),
    "Pulumi": ("pulumi",),
    "AWS": ("aws", "amazon web services"),
    "Azure": ("azure", "microsoft azure"),
    "Google Cloud": ("google cloud", "gcp", "google cloud platform"),
    "Cloudflare": ("cloudflare",),
    "CI/CD": ("ci/cd", "ci-cd", "continuous integration", "continuous delivery", "continuous deployment"),
    "GitHub Actions": ("github actions",),
    "GitLab CI": ("gitlab ci", "gitlab ci/cd"),
    "Jenkins": ("jenkins",),
    "Git": ("git",),
    "GitHub": ("github",),
    "GitLab": ("gitlab",),
    "Linux": ("linux", "ubuntu", "debian", "centos"),
    "Bash": ("bash", "shell scripting", "shell script"),
    "PowerShell": ("powershell",),
    "Nginx": ("nginx",),
    "Prometheus": ("prometheus",),
    "Grafana": ("grafana",),
    "Datadog": ("datadog",),
    "OpenTelemetry": ("opentelemetry", "otel"),
    "Kafka": ("kafka", "apache kafka"),
    "RabbitMQ": ("rabbitmq", "rabbit mq"),
    "Celery": ("celery",),
    "Airflow": ("airflow", "apache airflow"),
    "dbt": ("dbt",),
    "Spark": ("apache spark", "pyspark", "spark"),
    "Hadoop": ("hadoop",),
    "Pandas": ("pandas",),
    "NumPy": ("numpy",),
    "Scikit-learn": ("scikit-learn", "scikit learn", "sklearn"),
    "PyTorch": ("pytorch", "torch"),
    "TensorFlow": ("tensorflow",),
    "Keras": ("keras",),
    "Hugging Face": ("hugging face", "huggingface"),
    "LangChain": ("langchain",),
    "LLMs": ("llm", "llms", "large language model", "large language models", "generative ai", "genai", "gen ai"),
    "Prompt Engineering": ("prompt engineering",),
    "RAG": ("rag", "retrieval-augmented generation", "retrieval augmented generation"),
    "Machine Learning": ("machine learning", "ml"),
    "Deep Learning": ("deep learning",),
    "NLP": ("nlp", "natural language processing"),
    "Computer Vision": ("computer vision", "cv models"),
    "MLOps": ("mlops",),
    "Microservices": ("microservices", "microservice architecture", "microservice"),
    "Event-Driven Architecture": ("event-driven", "event driven architecture", "event-driven architecture"),
    "Distributed Systems": ("distributed systems", "distributed system"),
    "System Design": ("system design", "distributed architecture"),
    "Object-Oriented Programming": ("oop", "object-oriented", "object oriented programming"),
    "Design Patterns": ("design patterns",),
    "Data Structures": ("data structures",),
    "Algorithms": ("algorithms",),
    "TDD": ("tdd", "test-driven development", "test driven development"),
    "Unit Testing": ("unit testing", "unit tests"),
    "Integration Testing": ("integration testing", "integration tests"),
    "Pytest": ("pytest",),
    "Playwright": ("playwright",),
    "Cypress": ("cypress",),
    "Jest": ("jest",),
    "Vitest": ("vitest",),
    "Selenium": ("selenium",),
    "JMeter": ("jmeter",),
    "Agile": ("agile", "scrum", "kanban"),
    "Jira": ("jira",),
    "Confluence": ("confluence",),
    "Figma": ("figma",),
    "Product Management": ("product management", "product roadmap", "product strategy"),
    "Project Management": ("project management", "pmp"),
    "Stakeholder Management": ("stakeholder management", "stakeholder communication"),
    "A/B Testing": ("a/b testing", "a/b tests", "ab testing", "experimentation"),
    "Data Analysis": ("data analysis", "data analytics", "analytics"),
    "Data Visualization": ("data visualization", "data visualisation"),
    "Tableau": ("tableau",),
    "Power BI": ("power bi", "powerbi"),
    "Looker": ("looker",),
    "Excel": ("excel", "microsoft excel", "spreadsheets"),
    "Salesforce": ("salesforce",),
    "HubSpot": ("hubspot",),
    "SEO": ("seo", "search engine optimization"),
    "Content Marketing": ("content marketing", "copywriting"),
    "Cybersecurity": ("cybersecurity", "cyber security", "information security", "infosec"),
    "OWASP": ("owasp",),
    "Penetration Testing": ("penetration testing", "pentesting", "pen testing"),
    "OAuth 2.0": ("oauth", "oauth2", "oauth 2.0"),
    "JWT": ("jwt", "json web token", "json web tokens"),
    "Accessibility": ("accessibility", "wcag", "a11y"),
    "Performance Optimization": ("performance optimization", "performance optimisation", "web performance"),
    "Observability": ("observability",),
    "Technical Writing": ("technical writing", "technical documentation"),
    "Communication": ("communication", "communication skills"),
    "Leadership": ("leadership", "team leadership", "people management"),
    "Mentoring": ("mentoring", "mentorship", "coaching"),
    "Cross-functional Collaboration": ("cross-functional", "cross functional collaboration"),
}

# Remove accidental duplicate key cleanly while preserving insertion order.
SKILL_CATALOG: tuple[str, ...] = tuple(dict.fromkeys(SKILL_ALIASES.keys()))

_SPECIAL_TOKENS = {
    ".NET": re.compile(r"(?<![\w.])\.net(?![\w])", re.IGNORECASE),
    "C++": re.compile(r"(?<![\w+])c\+\+|cpp(?![\w])", re.IGNORECASE),
    "C#": re.compile(r"(?<![\w#])c#(?![\w])|c-sharp|csharp", re.IGNORECASE),
}


def _build_alias_patterns() -> list[tuple[str, re.Pattern[str]]]:
    patterns: list[tuple[str, re.Pattern[str]]] = []
    for canonical, aliases in SKILL_ALIASES.items():
        for alias in aliases:
            escaped = re.escape(alias)
            # Word boundaries that also work for tokens containing +, #, ., /.
            left = r"(?<![A-Za-z0-9_])"
            right = r"(?![A-Za-z0-9_])"
            if alias.endswith(("+", "#")) or canonical == "C":
                right = r"(?![A-Za-z0-9_+#])"
            if alias.startswith((".", "#")):
                left = r"(?<![A-Za-z0-9_.])"
            patterns.append((canonical, re.compile(f"{left}{escaped}{right}", re.IGNORECASE)))
    return patterns


_ALIAS_PATTERNS: tuple[tuple[str, re.Pattern[str]], ...] = tuple(_build_alias_patterns())
_SPECIAL_PATTERNS: tuple[tuple[str, re.Pattern[str]], ...] = tuple(_SPECIAL_TOKENS.items())


def _skill_priority_in_order(text: str, found: set[str]) -> list[str]:
    """Order skills by first appearance in text, breaking ties by catalog order."""
    positions: dict[str, int] = {}
    for canonical, pattern in (*_SPECIAL_PATTERNS, *_ALIAS_PATTERNS):
        if canonical not in found or canonical in positions:
            continue
        match = pattern.search(text)
        if match is not None:
            positions[canonical] = match.start()
    return sorted(found, key=lambda skill: (positions.get(skill, 10**9), skill))


def extract_skills_from_text(text: str | None) -> list[str]:
    """Return canonical skills mentioned in `text` (ordered by first mention)."""
    if not text:
        return []
    found: set[str] = set()
    for canonical, pattern in _SPECIAL_PATTERNS:
        if pattern.search(text):
            found.add(canonical)
    for canonical, pattern in _ALIAS_PATTERNS:
        if canonical in found:
            continue
        if pattern.search(text):
            found.add(canonical)
    return _skill_priority_in_order(text, found)


def skill_mention_count(text: str | None, skill: str) -> int:
    """Count mentions of a canonical skill (or its aliases) in `text`."""
    if not text:
        return 0
    aliases = SKILL_ALIASES.get(skill, (skill,))
    total = 0
    for alias in dict.fromkeys(aliases):
        left = r"(?<![A-Za-z0-9_.])" if alias.startswith((".", "#")) else r"(?<![A-Za-z0-9_])"
        right = r"(?![A-Za-z0-9_+#])" if alias.endswith(("+", "#")) else r"(?![A-Za-z0-9_])"
        total += len(re.findall(f"{left}{re.escape(alias)}{right}", text, flags=re.IGNORECASE))
    return total


def canonicalize_skill_name(raw: str) -> str:
    """Normalize a user-entered skill string to a canonical catalog name when known."""
    cleaned = " ".join((raw or "").strip().split())
    if not cleaned:
        return ""
    lower = cleaned.lower()
    for canonical, aliases in SKILL_ALIASES.items():
        if lower == canonical.lower() or lower in {a.lower() for a in aliases}:
            return canonical
    return cleaned
