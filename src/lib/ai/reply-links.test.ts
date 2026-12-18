import { expect, test } from 'vitest'
import { disallowedLinks, findLinks, isOfficialPriorityLink, linkHosts } from './reply-links'

test('finds scheme, www and bare-domain links, without trailing punctuation', () => {
  expect(findLinks('See https://evil.example/x?a=1. Or www.foo.io, or bar.com/help).')).toEqual([
    'https://evil.example/x?a=1',
    'www.foo.io',
    'bar.com/help',
  ])
})

test('does not mistake codes, versions, product names or email addresses for links', () => {
  expect(findLinks('Error 535 5.7.3 / 5.7.139 in Priority 24.1, ASP.NET, Priority.exe')).toEqual([])
  expect(findLinks('Write to support@acme.com')).toEqual([])
})

test('finds links inside Hebrew text', () => {
  expect(linkHosts('שלום, היכנסו לhttps://Evil.co.il/login ואז לwww.priority-software.com')).toEqual(['evil.co.il', 'priority-software.com'])
})

test('only official Priority hosts over http(s) are allowed', () => {
  expect(isOfficialPriorityLink('https://www.priority-software.com/support')).toBe(true)
  expect(isOfficialPriorityLink('https://prioritysoftware.github.io/restapi/')).toBe(true)
  expect(isOfficialPriorityLink('cdn.priority-software.com/doc.pdf')).toBe(true)
  expect(isOfficialPriorityLink('https://priority-software.com.evil.io/')).toBe(false)
  expect(isOfficialPriorityLink('https://evilpriority-software.com/')).toBe(false)
  expect(isOfficialPriorityLink('ftp://priority-software.com/')).toBe(false)
  expect(disallowedLinks('https://priority-software.com and https://t.me/x and https://t.me/x')).toEqual(['https://t.me/x'])
})
