#!/usr/bin/env python3
"""Prepare a queue entry locally. Review diff, then commit/push current branch."""
import argparse, hashlib, json, pathlib, re, sys

def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('id');p.add_argument('script');a=p.parse_args()
    if not re.fullmatch('[a-z0-9][a-z0-9-]{0,59}',a.id):p.error('Invalid id')
    root=pathlib.Path(__file__).resolve().parents[2]
    source=pathlib.Path(a.script).read_bytes()
    if len(source)>262144:p.error('Script exceeds 256 KB')
    queue_path=root/'blender-jobs/queue.json';queue=json.loads(queue_path.read_text())
    if any(j['id']==a.id for j in queue['jobs']):p.error('Job id already exists; use a new unique id')
    if len(queue['jobs'])>=50:p.error('Queue full; archive completed entries first')
    target=root/'blender-jobs/scripts'/f'{a.id}.py'
    if target.exists():p.error('Script already exists')
    target.write_bytes(source)
    queue['jobs'].append({'id':a.id,'script':target.relative_to(root).as_posix(),'sha256':hashlib.sha256(source).hexdigest()})
    queue_path.write_text(json.dumps(queue,indent=2)+'\n')
    print('Prepared. Review script and queue; commit/push on current branch. No execution requested until PC user approves.')
if __name__=='__main__':main()
