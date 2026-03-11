---
name: documentation
description: Create and maintain technical documentation including API docs, README files, inline comments, and architecture guides. Use when documenting code, APIs, or project setup.
---

## Documentation types

### README files
Include:
- Project description and purpose
- Installation instructions
- Usage examples
- Configuration options
- Contributing guidelines
- License information

### API documentation
Document:
- Endpoint URLs and HTTP methods
- Request parameters and body format
- Response format and status codes
- Authentication requirements
- Rate limits and error codes
- Usage examples with curl or code

### Inline comments
Use comments for:
- Complex algorithms or business logic
- Non-obvious decisions or workarounds
- TODOs and FIXMEs with context
- Public API documentation (JSDoc, TSDoc, etc.)

Don't comment:
- What the code does (code should be self-explanatory)
- Obvious operations
- Commented-out code (use version control instead)

### Architecture documentation
Explain:
- System architecture and component relationships
- Data flow and state management
- Design decisions and trade-offs
- Deployment architecture
- Security considerations

## Documentation standards

**Be clear and concise**: Use simple language, avoid jargon

**Include examples**: Show real usage, not just descriptions

**Keep it updated**: Update docs when code changes

**Use proper formatting**: Markdown, proper headings, code blocks

**Link related docs**: Cross-reference related documentation

## JSDoc/TSDoc format

```typescript
/**
 * Calculates the total price including tax
 * @param price - Base price before tax
 * @param taxRate - Tax rate as decimal (e.g., 0.08 for 8%)
 * @returns Total price including tax
 * @throws {Error} If price or taxRate is negative
 */
function calculateTotal(price: number, taxRate: number): number {
  if (price < 0 || taxRate < 0) {
    throw new Error('Price and tax rate must be non-negative')
  }
  return price * (1 + taxRate)
}
```
