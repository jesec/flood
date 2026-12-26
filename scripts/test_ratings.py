"""Offline regression checks. Run python3 scripts/test_ratings.py."""
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import ratings


class FilmwebTest(unittest.TestCase):
    def test_exact_match_only(self):
        hits = [{'type': kind, 'matchedTitle': 'Example', 'id': n}
                for n, kind in enumerate(['serial', 'film', 'film'], 1)]

        def response(route):
            if route.startswith('live/'):
                return {'searchHits': hits}
            return {'year': 2010, 'entityName': 'serial' if route == 'film/1/preview' else 'film',
                    'title': {'title': 'Mój serial'}}

        with patch.object(ratings, 'filmweb_api', response):
            self.assertEqual(ratings.filmweb_path('Example', '2010', 'series'),
                             '/serial/M%C3%B3j+serial-2010-1')
            self.assertEqual(ratings.filmweb_path('Example', '2010', 'movie'), '')
            self.assertEqual(ratings.filmweb_path('Example', '2009', 'series'), '')
            self.assertEqual(ratings.filmweb_path('Example', '', 'series'), '')

    def test_index(self):
        with tempfile.TemporaryDirectory() as directory:
            src = Path(directory) / 'list.txt'
            idx = Path(directory) / 'index.json'
            names = ['Example.S01E01.mkv', 'Example.S02E02.mkv']
            src.write_text('\n'.join(names))
            argv = ['ratings.py', str(src), '--flood-json', str(idx)]
            with patch.object(ratings, 'lookup', return_value=('2010','Example','8.1/10','Drama')), \
                    patch.object(ratings, 'filmweb_path', return_value='/serial/Example-2010-1') as resolve, \
                    patch('sys.argv', argv):
                ratings.main()
                resolve.assert_not_called()
                self.assertEqual(json.loads(idx.read_text()), dict.fromkeys(names, 8.1))
                argv.append('--filmweb')
                ratings.main()
                resolve.assert_called_once_with('Example', '2010', 'series')
                self.assertEqual(json.loads(idx.read_text()), dict.fromkeys(
                    names, {'score': 8.1, 'filmweb': '/serial/Example-2010-1'}))


if __name__ == '__main__':
    unittest.main()
