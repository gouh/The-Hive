---
name: refactoring
description: Improve code structure, readability, and maintainability without changing functionality. Use when cleaning up code, applying design patterns, or reducing technical debt.
---

## Refactoring principles

1. **Keep it working**: Ensure tests pass before and after refactoring
2. **Small steps**: Make incremental changes, not massive rewrites
3. **Test coverage**: Have good tests before refactoring
4. **One thing at a time**: Don't mix refactoring with new features

## Common refactorings

### Extract function
Break large functions into smaller, focused ones:
```javascript
// Before: One large function
function processOrder(order) {
  // 50 lines of code
}

// After: Multiple focused functions
function validateOrder(order) { ... }
function calculateTotal(order) { ... }
function saveOrder(order) { ... }
```

### Remove duplication (DRY)
Extract repeated code into reusable functions or components

### Improve naming
Replace unclear names with descriptive ones:
- `data` → `userProfile`
- `temp` → `formattedDate`
- `x` → `itemCount`

### Simplify conditionals
Replace complex if/else chains with early returns, switch statements, or lookup tables

### Apply SOLID principles
- Single Responsibility: One class/function, one purpose
- Open/Closed: Open for extension, closed for modification
- Liskov Substitution: Subtypes must be substitutable
- Interface Segregation: Many specific interfaces over one general
- Dependency Inversion: Depend on abstractions, not concretions

## Code smells to fix

- Functions longer than 20-30 lines
- Deeply nested conditionals (> 3 levels)
- Duplicate code blocks
- Magic numbers without explanation
- God classes that do too much
- Long parameter lists (> 3-4 parameters)
- Comments explaining what code does (code should be self-explanatory)
