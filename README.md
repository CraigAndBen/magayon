# Magayon

**A programming language with Bikol keywords, written in JavaScript (Node.js).**

The name comes from *Daragang Magayon*, the legend of Mayon Volcano in the Bicol Region of the Philippines. *Magayon* means "beautiful" in Bikol.

Everything the programmer sees is in Bikol: the keywords, the built-in functions, and even the error messages.

## Example

```
// A first program in Magayon
ilaag edad = 20

kun edad >= 18 {
    sabihon("Adulto ka na")
} kundi {
    sabihon("Aki ka pa")
}

gibuhon kuwadrado(x) {
    ibalik x * x
}

para i hali 1 hasta 5 {
    sabihon("An kuwadrado kan", i, "iyo", kuwadrado(i))
}
```

Output:

```
Adulto ka na
An kuwadrado kan 1 iyo 1
An kuwadrado kan 2 iyo 4
An kuwadrado kan 3 iyo 9
An kuwadrado kan 4 iyo 16
An kuwadrado kan 5 iyo 25
```

## Getting started

You need [Node.js](https://nodejs.org) (version 16 or newer). There are no other dependencies.

```
node magayon.js examples/halimbawa.mgy
node magayon.js examples/input-asin-listahan.mgy
```

Magayon programs use the `.mgy` file extension.

## Keywords

| Concept | Magayon | English meaning |
|---|---|---|
| variable | `ilaag x = 5` | to place / put |
| if / else / else if | `kun` / `kundi` / `kundi kun` | if / else / else if |
| while loop | `samantang kondisyon { }` | while |
| for loop | `para i hali 1 hasta 10 { }` | for i from 1 to 10 (inclusive) |
| function | `gibuhon pangaran(a, b) { }` | to make |
| return | `ibalik` | to return |
| true / false / null | `tama` / `sala` / `mayo` | correct / wrong / none |
| and / or / not | `asin` / `o` / `dai` | and / or / not |

## Built-in functions

| Function | Description |
|---|---|
| `sabihon(...)` | Print values to the screen (separated by spaces) |
| `hapot("question")` | Ask a question and read a line of input (always returns text) |
| `numero(text)` | Convert text to a number; returns `mayo` if it isn't a number |
| `halaba(x)` | Length of a string or a list |
| `dugang(list, x)` | Add an item to the end of a list |
| `bilog(n)` | Round a number |
| `ugat(n)` | Square root |
| `random(n)` | Random whole number from 0 to n-1 |

## Lists

```
ilaag prutas = ["mangga", "saging", "pinya"]
dugang(prutas, "niyog")
sabihon(prutas[0])         // mangga (indexes start at 0)
prutas[1] = "lansones"
sabihon(halaba(prutas))    // 4
```

## Input

```
ilaag pangaran = hapot("Ano an pangaran mo?")
ilaag edad = numero(hapot("Pilan an edad mo?"))
sabihon("Marhay na aldaw,", pangaran)
```

`hapot()` always returns text, so wrap it in `numero()` when you need a number.

## Error messages

Errors are reported in Bikol with the line number:

```
Sala sa linya 1: mayo nin variable na "xyz"
Sala sa linya 2: an numero na 5 nasa luwas kan listahan
Sala sa linya 1: dai puedeng i-divide sa zero
```

## How it works

Magayon is a tree-walking interpreter in a single file (`magayon.js`) with three stages:

```
source text → LEXER → tokens → PARSER → syntax tree (AST) → INTERPRETER → result
```

1. **Lexer** splits the source text into tokens (keywords, names, numbers, strings, operators).
2. **Parser** checks the grammar and builds a syntax tree, including operator precedence (using recursive descent).
3. **Interpreter** walks the tree and executes it, handling scopes, functions, and `ibalik` (return).

This makes the project a good starting point for learning how programming languages work.

## Customizing the language

At the top of `magayon.js`:

- `KEYWORDS` lists the language's keywords.
- `MSG` holds all the error messages.

If you rename a keyword, also update the matching word inside `parse()` where it is used. Built-in function names live in `makeGlobals()`.

## Help wanted: Bikol speakers

The author is not a native Bikol speaker, so some words may not be the most natural choice, and usage can differ between areas (Naga, Legazpi, Sorsogon, Masbate, and others). Words that most deserve a second look: `ilaag`, `samantang`, `gibuhon`, `hapot`, `dugang`, and the sentence wording of the error messages.

Pull requests and issues suggesting better Bikol words are very welcome.

## Roadmap

- [ ] `putulon` and `ituloy` (break / continue)
- [ ] Objects / dictionaries
- [ ] A `para kada ... sa ...` loop over lists
- [ ] Web playground
- [ ] Support for other Bikol dialects

## License

[MIT](LICENSE)