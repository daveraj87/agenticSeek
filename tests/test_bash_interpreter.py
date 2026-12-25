import os
import tempfile
import unittest
from unittest.mock import patch

from sources.tools.BashInterpreter import BashInterpreter


class TestBashInterpreterSaving(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        with patch.dict(os.environ, {"WORK_DIR": self.tmp.name}):
            self.bash = BashInterpreter()

    def tearDown(self):
        self.tmp.cleanup()

    def read(self, name):
        with open(os.path.join(self.tmp.name, name)) as f:
            return f.read()

    def test_note_words_are_not_mistaken_for_programs(self):
        note = "good goals: learn python, go java shopping"
        self.bash.execute([f'echo "{note}" > a.txt'])
        self.assertEqual(self.read("a.txt"), note + "\n")
        self.bash.execute(["echo goals > golf.txt"])
        self.assertEqual(self.read("golf.txt"), "goals\n")

    def test_multi_line_note_keeps_its_lines(self):
        self.bash.execute(["\ncat << 'EOF' > b.txt\ngo to the bank\npython (the book)\nEOF\n"])
        self.assertEqual(self.read("b.txt"), "go to the bank\npython (the book)\n")

    def test_running_code_is_reported_not_silently_skipped(self):
        for command in ["python3 x.py", "go run x.go", "ls && /usr/bin/java X", "FOO=1 gcc x.c",
                        "cat << EOF > x.py\nhi\nEOF\npython x.py"]:
            output = self.bash.execute([command])
            self.assertIn("Command not run", output, command)
            self.assertTrue(self.bash.execution_failure_check(output), command)


if __name__ == "__main__":
    unittest.main()
