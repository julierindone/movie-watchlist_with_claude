FROM node:24-slim

WORKDIR /workspace

# Bind servers (e.g. the MCP inspector) to all interfaces by default, so
# Docker's port mapping can reach them without having to set HOST manually.
ENV HOST=0.0.0.0

RUN apt-get update && apt-get install -y \
    curl \
    git \
    bash \
    ca-certificates \
    nano \
    procps \
    && rm -rf /var/lib/apt/lists/*

# Install Python
# fastmcp, starlette, sqlite-vec, and sentence-transformers back mcp/storage/server.py
# and mcp/retrieval/server.py; "mcp<2" is the separate SDK coursetools_server.py uses.
RUN apt-get update && apt-get install -y python3 python3-pip python-is-python3 && \
    pip3 install --break-system-packages "mcp<2" fastmcp starlette sqlite-vec sentence-transformers

# Install Claude Code
RUN npm install -g @anthropic-ai/claude-code

# Set up Claude Code configuration directory and copy settings template
RUN mkdir -p /root/.claude/skills
COPY .claude/skills/ /root/.claude/skills/

# Copy agents into Claude Code agents directory
RUN mkdir -p /root/.claude/agents
COPY .claude/agents/ /root/.claude/agents/

# Copy output styles
RUN mkdir -p /root/.claude/output-styles
COPY .claude/output-styles/ /root/.claude/output-styles/

# Claude Code configuration: default settings + status line
COPY settings.json /root/.claude/settings.json
COPY statusline.sh /root/.claude/statusline.sh
RUN chmod +x /root/.claude/statusline.sh

# Copy entrypoint script
COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod +x /usr/local/bin/docker-entrypoint.sh

# Student shell quality-of-life improvements
RUN echo 'export PS1="ai-course:\\w# "' >> /root/.bashrc && \
    echo 'alias ll="ls -alF"' >> /root/.bashrc && \
    echo 'alias la="ls -A"' >> /root/.bashrc && \
    echo 'alias l="ls -CF"' >> /root/.bashrc

# Configure git
RUN git config --global user.name "Julie Rindone" && \
    git config --global user.email "julie.rindone@gmail.com" && \
    git config --global core.autocrlf input && \
    git config --global --add safe.directory /workspace

COPY package.json .
COPY package-lock.json .
RUN npm ci

ENTRYPOINT ["docker-entrypoint.sh"]
CMD ["/bin/bash"]
