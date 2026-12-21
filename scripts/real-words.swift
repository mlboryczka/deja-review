// Reads words, one a line, and writes back those that the Mac's own spelling
// dictionary for a language has: `real-words es < words.txt`. A helper of
// scripts/near-words.mjs, which compiles and runs it. macOS only.
import AppKit

let lang = CommandLine.arguments[1]
let checker = NSSpellChecker.shared
var words: [String] = []
while let line = readLine() { if !line.isEmpty { words.append(line) } }

let size = 400
var i = 0
while i < words.count {
  autoreleasepool {
    let chunk = Array(words[i..<min(i + size, words.count)])
    let text = chunk.joined(separator: "\n")
    let length = (text as NSString).length
    var bad = Set<Int>()
    var at = 0
    while at < length {
      let r = checker.checkSpelling(of: text, startingAt: at, language: lang, wrap: false, inSpellDocumentWithTag: 0, wordCount: nil)
      if r.location == NSNotFound || r.length == 0 { break }
      bad.insert(r.location)
      at = r.location + r.length
    }
    var pos = 0
    var out = ""
    for w in chunk {
      if !bad.contains(pos) { out += w + "\n" }
      pos += (w as NSString).length + 1
    }
    print(out, terminator: "")
  }
  i += size
}
