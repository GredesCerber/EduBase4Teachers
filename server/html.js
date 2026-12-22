// Reads values out of HTML pages from other sites. Uses the libraries under cheerio directly:
// cheerio 1.2.0 still needs releases that slow down or overflow the stack on deeply nested pages.
import { parse } from 'parse5'
import { adapter as treeAdapter } from 'parse5-htmlparser2-tree-adapter'
import { compile } from 'css-select'
import * as dom from 'domutils'

export function parseHtml(html) {
  const page = parse(html, { treeAdapter })
  // The content of <template> is not part of the page that people see
  for (const template of dom.getElementsByTagName('template', page)) template.children = []
  return page
}

// Descendants of `node` that match the selector, in document order. css-select only compiles the
// selector: domutils walks the tree in linear time, css-select's own search does not.
export const findAll = (node, selector) => dom.findAll(compile(selector), node.children)
export const findFirst = (node, selector) => dom.findOne(compile(selector), node.children)

// Both accept null, so a missing element reads as empty
export const text = (node) => (node ? dom.textContent(node) : '')
export const attr = (node, name) => node?.attribs?.[name]
