"""Dependency-free structural regression tests for the static site."""
import os
import re
import unittest
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(os.environ.get('SITE_ROOT', Path(__file__).resolve().parents[1]))
BOOKING = 'https://calendar.google.com/calendar/appointments/schedules/AcZssZ3_2ByXmEe9E0c6wsrfu4Cp4Nu03tUD45-xtNpioFIloNom24cDbFUs9xc1hYBol0RcDhxBMulI'
CHAPTERS = ['start', 'check', 'offer', 'arbeitsweise', 'steckbrief', 'einblicke', 'contact']

class Document(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.nodes = []
        self.feed(path.read_text())
    def handle_starttag(self, tag, attrs):
        self.nodes.append((tag, dict(attrs)))

class SiteTests(unittest.TestCase):
    def setUp(self):
        self.doc = Document(ROOT / 'index.html')
        self.html = (ROOT / 'index.html').read_text()

    def test_seven_chapters_in_order(self):
        self.assertEqual([a['id'] for t, a in self.doc.nodes if 'data-chapter' in a], CHAPTERS)

    def test_unique_ids_and_working_local_anchors(self):
        ids = [a['id'] for t, a in self.doc.nodes if 'id' in a]
        self.assertEqual(len(ids), len(set(ids)))
        for tag, a in self.doc.nodes:
            if a.get('href', '').startswith('#'):
                self.assertIn(a['href'][1:], ids)

    def test_dot_navigation_matches_chapters(self):
        dots = [a for t, a in self.doc.nodes if 'chapter-dot' in a.get('class', '').split()]
        self.assertEqual([a['href'][1:] for a in dots], CHAPTERS)
        self.assertTrue(all(a.get('aria-label') for a in dots))

    def test_exact_booking_link_not_an_embed(self):
        links = [a for t, a in self.doc.nodes if 'booking-link' in a.get('class', '').split()]
        self.assertEqual(len(links), 1)
        self.assertEqual(links[0]['href'], BOOKING)
        self.assertIn('noreferrer', links[0]['rel'])
        self.assertFalse(any(t == 'iframe' for t, a in self.doc.nodes))

    def test_no_remote_autoload_resources(self):
        for tag, a in self.doc.nodes:
            if tag in ('script', 'img', 'iframe', 'link'):
                url = a.get('src', a.get('href', '')).split('?')[0]
                self.assertFalse(url.startswith(('https://', 'http://', '//')), url)

    def test_local_resources_exist(self):
        for tag, a in self.doc.nodes:
            if tag in ('script', 'img', 'link'):
                url = a.get('src', a.get('href', '')).split('?')[0]
                if url and not url.startswith(('data:', 'http', '//', '#')):
                    self.assertTrue((ROOT / url).is_file(), url)

    def test_fonts_are_woff2_and_licensed(self):
        css = (ROOT / 'assets/fonts/fonts.css').read_text()
        self.assertNotIn('fonts.gstatic.com', css)
        for url in re.findall(r'url\(([^)]+)\)', css):
            self.assertEqual((ROOT / 'assets/fonts' / url).read_bytes()[:4], b'wOF2')
        self.assertEqual(len(list((ROOT / 'assets/fonts').glob('LICENSE-*.txt'))), 3)

    def test_sender_and_legal_pages(self):
        for name in ('index.html', 'impressum.html', 'datenschutz.html'):
            text = (ROOT / name).read_text()
            self.assertIn('Julius Nischk', text)
            self.assertIn('Seylerstraße 5', text)
            self.assertIn('14059 Berlin', text)
        self.assertIn('href="impressum.html"', self.html)
        self.assertIn('href="datenschutz.html"', self.html)

    def test_contact_address(self):
        for name in ('index.html', 'impressum.html', 'datenschutz.html'):
            text = (ROOT / name).read_text(encoding='utf-8')
            self.assertIn('mailto:julius@krafting.ai', text, name)
            self.assertNotIn('icloud', text.lower(), name)
        self.assertIn("CONTACT_EMAIL = 'julius@krafting.ai'", self.html)

    def test_no_scroll_snapping(self):
        # Snapping pulls the page away from the footer in tall windows.
        for name in ('experience.css', 'index.html'):
            self.assertNotIn('scroll-snap', (ROOT / name).read_text())

    def test_existing_forms_and_offer_preserved(self):
        ids = {a.get('id') for t, a in self.doc.nodes}
        self.assertTrue({'quiz', 'result', 'contact-form', 'newsletter-form', 'lang-toggle', 'photo-open'} <= ids)
        self.assertIn('3.000&nbsp;€', self.html)
        self.assertIn('https://buttondown.com/api/emails/embed-subscribe/krafting-ai', self.html)
        self.assertIn("if (persist)", self.html)
        self.assertIn('window.location.href = \'mailto:\'', self.html)
        self.assertIn('id="quiz-local-note"', self.html)
        self.assertIn('Nichts wird gesendet, du bleibst auf der Seite.', self.html)

if __name__ == '__main__':
    unittest.main()
