# Kiro Configuration

This directory contains agent configurations and skills for OpenCode Starfield.

## Structure

```
configs/kiro/
├── agents/          # Agent configuration files
│   ├── boss-agent.json
│   ├── subagent.json
│   └── custom-agent.json
├── skills/          # Skill definitions (AgentSkills.io spec)
│   ├── code-review.skill.md
│   ├── debugging.skill.md
│   ├── testing.skill.md
│   ├── refactoring.skill.md
│   └── documentation.skill.md
└── README.md
```

## Agent Types

### Boss Agent
- **Personality:** Boss
- **Skills:** code-review, refactoring, debugging, testing, documentation
- **Use Case:** Senior-level development, architecture decisions, code reviews

### Subagent
- **Personality:** Subagent
- **Skills:** debugging, testing, documentation
- **Use Case:** Task execution, implementation, testing

### Custom Agent
- **Personality:** Custom
- **Skills:** Configurable
- **Use Case:** Flexible agent for specific needs

## Skills

All skills follow the [AgentSkills.io specification](https://agentskills.io/specification).

### Available Skills

1. **code-review** - Comprehensive code analysis and review
2. **debugging** - Bug identification and fixing
3. **testing** - Test creation and execution
4. **refactoring** - Code improvement and optimization
5. **documentation** - Technical documentation creation

## Development Mode

In development, skills are referenced using absolute paths:
```
/Users/hugh/Documents/projects/personal/opencode-starfield/configs/kiro/skills/
```

## Production Mode

In production, skills will be installed to:
```
~/.config/opencode-starfield/kiro/skills/
```

## Usage

Agents are created dynamically in the UI and reference these base configurations. The system:

1. Loads agent template from `agents/`
2. Injects agent-specific name and personality
3. References skills from `skills/` directory
4. Creates runtime config in project's `.kiro/agents/` directory

## References

- [Kiro Custom Agents](https://kiro.dev/docs/cli/custom-agents/creating/)
- [Kiro Configuration Reference](https://kiro.dev/docs/cli/custom-agents/configuration-reference/)
- [Kiro Skills](https://kiro.dev/docs/cli/skills/)
- [AgentSkills.io Specification](https://agentskills.io/specification)
