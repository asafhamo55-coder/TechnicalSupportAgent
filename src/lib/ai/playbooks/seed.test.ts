import { describe, expect, test } from 'vitest'
import { PLAYBOOKS, playbookToKnowledge, readPlaybook } from './seed'

describe('email playbook', () => {
  test('is a draft pending review', async () => {
    const md = await readPlaybook('email')
    expect(md.startsWith('<!-- DRAFT — pending Asaf review -->')).toBe(true)
  })

  test('covers the 10 required points, in order', async () => {
    const md = await readPlaybook('email')
    const sections = md.split(/^## /m).slice(1)
    const required = [
      /Priority Connect[\s\S]*Outlook[\s\S]*Other Servers[\s\S]*MAILSERVERS[\s\S]*(?:wipes|replaces)/i,
      /535 5\.7\.3[\s\S]*5\.7\.139/,
      /5\.7\.57/,
      /587[\s\S]*STARTTLS[\s\S]*465/,
      /Authenticated SMTP/,
      /app password/i,
      /plugin/i,
      /MAILCRM/,
      /TTS/,
      /Send Test Message/,
    ]
    expect(sections.length).toBeGreaterThanOrEqual(10)
    required.forEach((re, i) => {
      expect(sections[i], `section ${i + 1}`).toMatch(new RegExp(`^${i + 1}\\.`))
      expect(sections[i], `section ${i + 1}`).toMatch(re)
    })
  })

  test('cites the research sources', async () => {
    const md = await readPlaybook('email')
    for (const url of [
      'https://cdn.priority-software.com/docs/SOP_Setup_Email_22_1_E.html',
      'https://prioritysoftware.github.io/sdk/Send-Mail',
      'https://techcommunity.microsoft.com/blog/exchange/updated-exchange-online-smtp-auth-basic-authentication-deprecation-timeline/4489835',
      'https://learn.microsoft.com/en-us/exchange/client-developer/legacy-protocols/how-to-authenticate-an-imap-pop-smtp-application-by-using-oauth',
      'https://learn.microsoft.com/en-us/exchange/mail-flow-best-practices/how-to-set-up-a-multifunction-device-or-application-to-send-email-using-microsoft-365-or-office-365',
    ]) {
      expect(md).toContain(url)
    }
  })
})

describe('playbookToKnowledge', () => {
  test('maps a playbook to an official playbook item, without the draft marker', () => {
    const k = playbookToKnowledge('email', '<!-- DRAFT — pending Asaf review -->\n# Email playbook\n\nBody text')
    expect(k).toEqual({
      sourceKey: 'playbook',
      externalId: 'email',
      sourceUrl: null,
      title: 'Email playbook',
      language: 'en',
      docType: 'playbook',
      trustTier: 'official',
      priorityVersions: [],
      interface: 'any',
      category: 'Email',
      publishedAt: null,
      updatedAt: null,
      body: '# Email playbook\n\nBody text',
    })
  })

  test('lists email as the only v1 playbook', () => {
    expect(PLAYBOOKS).toEqual(['email'])
  })
})
