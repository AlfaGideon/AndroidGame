import hashlib, importlib.util, json, pathlib, unittest
path=pathlib.Path(__file__).with_name('agent.py')
spec=importlib.util.spec_from_file_location('agent',path);agent=importlib.util.module_from_spec(spec);spec.loader.exec_module(agent)
class AgentTests(unittest.TestCase):
    def test_valid(self):
        self.assertTrue(agent.validate({'id':'job-1','script':'blender-jobs/scripts/job-1.py','sha256':'a'*64}))
    def test_paths_and_ids(self):
        for k,v in [('id','../escape'),('script','../../evil.py'),('script','blender-jobs/scripts/foo.py;exec'),('sha256','no')]:
            j={'id':'test','script':'blender-jobs/scripts/test.py','sha256':'a'*64};j[k]=v
            with self.assertRaises(ValueError):agent.validate(j)
    def test_queue_hash(self):
        root=pathlib.Path(__file__).resolve().parents[2]
        q=json.loads((root/'blender-jobs/queue.json').read_text())
        for j in q['jobs']:
            agent.validate(j)
            self.assertEqual(hashlib.sha256((root/j['script']).read_bytes()).hexdigest(),j['sha256'])
if __name__=='__main__':unittest.main()
