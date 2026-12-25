import os
import tempfile
import unittest
from unittest.mock import MagicMock, patch

from sources.agents.agent import Agent
from sources.router import AgentRouter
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

    def test_note_about_a_failure_still_counts_as_saved(self):
        output = self.bash.execute(['echo "chase the missing invoice, payment failed" > c.txt; cat c.txt'])
        self.assertFalse(self.bash.execution_failure_check(output))

    def test_real_failure_is_still_reported(self):
        output = self.bash.execute(["cat no-such-file"])
        self.assertTrue(self.bash.execution_failure_check(output))


class TestSimpleSaveRouting(unittest.TestCase):
    def test_one_step_saves(self):
        for text in ["Save the words buy milk into a file called shopping.txt",
                     "please write my ideas for this week into ideas.txt"]:
            self.assertTrue(AgentRouter.is_simple_save(None, text), text)

    def test_anything_bigger_is_planned_as_before(self):
        for text in ["Search the web for apps and save them in apps.txt",
                     "write a python script into ping.py",
                     "Save this to a.txt then email it",
                     "What is in notes.txt?"]:
            self.assertFalse(AgentRouter.is_simple_save(None, text), text)

class TestEmptyReply(unittest.TestCase):
    def agent(self, *replies):
        agent = MagicMock()
        agent.llm.respond.side_effect = replies
        agent.extract_reasoning_text.return_value = ""
        agent.remove_reasoning_text.side_effect = lambda text: text
        return agent

    def test_asks_again_after_an_empty_reply(self):
        self.assertEqual(Agent.sync_llm_request(self.agent(None, "ok"))[0], "ok")

    def test_says_so_if_still_empty(self):
        with self.assertRaisesRegex(Exception, "empty reply"):
            Agent.sync_llm_request(self.agent(None, ""))


if __name__ == "__main__":
    unittest.main()
