#!/usr/bin/env python3
"""Consent-based Blender worker. Requires Python 3.10+, gh and Blender."""
import argparse, base64, hashlib, json, os, pathlib, re, shutil, subprocess, sys, time, zipfile
ID = re.compile(r'^[a-z0-9][a-z0-9-]{0,59}$')
ROOT = pathlib.Path(__file__).resolve().parent

def run(args, **kw):
    return subprocess.run(args, check=True, **kw)

def fetch(repo, branch, path):
    # gh reads credentials from its own credential store, never from chat.
    value = json.loads(subprocess.check_output(['gh', 'api', f'repos/{repo}/contents/{path}', '-X', 'GET', '-f', f'ref={branch}'], text=True))
    return base64.b64decode(value['content'])

def validate(job):
    if not isinstance(job, dict) or not ID.fullmatch(job.get('id', '')):
        raise ValueError('Invalid job id')
    path = job.get('script', '')
    if not re.fullmatch(r'blender-jobs/scripts/[a-z0-9-]+\.py', path):
        raise ValueError('Invalid script path')
    if not re.fullmatch('[a-f0-9]{64}', job.get('sha256', '')):
        raise ValueError('Invalid SHA256')
    if type(job.get('edgeLimit',60000)) is not int or not 1000 <= job.get('edgeLimit',60000) <= 1000000:
        raise ValueError('Invalid edge limit')
    return job

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--repo', default='AlfaGideon/AndroidGame')
    p.add_argument('--branch', default='arena/b089b0a5-androidgame')
    p.add_argument('--blender', default=shutil.which('blender'))
    p.add_argument('--workspace', default=str(pathlib.Path.home() / 'BastionBlenderJobs'))
    p.add_argument('--watch', action='store_true')
    p.add_argument('--interval', type=int, default=30)
    p.add_argument('--timeout', type=int, default=900)
    a = p.parse_args()
    if not re.fullmatch(r'[\w.-]+/[\w.-]+', a.repo): p.error('Invalid repository')
    if not a.blender or not pathlib.Path(a.blender).is_file(): p.error('Specify --blender with full path to Blender executable')
    if not shutil.which('gh'): p.error('Install GitHub CLI and run gh auth login locally')
    if a.interval < 15 or not 10 <= a.timeout <= 7200: p.error('Interval >=15; timeout 10..7200')
    workspace = pathlib.Path(a.workspace).resolve(); workspace.mkdir(parents=True, exist_ok=True)
    state_file = workspace / 'completed.json'
    state = json.loads(state_file.read_text()) if state_file.exists() else {}
    print('Blender agent: explicit approval for every script and every upload. Ctrl+C stops worker.')
    print('WARNING: Blender Python is NOT sandboxed. It can access your files and network.')
    def save():
        temp = state_file.with_suffix('.tmp'); temp.write_text(json.dumps(state, indent=2)); temp.replace(state_file)
    while True:
        try:
            queue = json.loads(fetch(a.repo, a.branch, 'blender-jobs/queue.json'))
            if queue.get('version') != 1 or len(queue.get('jobs', [])) > 50: raise ValueError('Invalid queue')
            for job in queue['jobs']:
                validate(job)
                identity = job['id'] + ':' + job['sha256']
                if state.get(identity): continue
                script = fetch(a.repo, a.branch, job['script'])
                if len(script) > 262144 or hashlib.sha256(script).hexdigest() != job['sha256']: raise ValueError('Script hash mismatch or oversized script')
                folder = workspace / job['id']
                if folder.exists():
                    print('Existing job directory; not overwriting:', folder); continue
                print('\nJOB:', job['id'], '\nSHA256:', job['sha256'])
                print('----- SCRIPT (escaped for terminal safety) -----')
                print(script.decode('utf-8').encode('unicode_escape').decode().replace('\\n','\n'))
                answer = input('Review the script. Type RUN to execute, SKIP to dismiss, anything else to defer: ').strip()
                if answer == 'SKIP': state[identity] = 'skipped'; save(); continue
                if answer != 'RUN': continue
                folder.mkdir(); (folder / 'job.py').write_bytes(script)
                shutil.copy2(ROOT / 'runner.py', folder / 'runner.py')
                print('Running in', folder)
                try:
                    with (folder / 'blender.log').open('w') as log:
                        # No shell expansion. New factory scene; .blend autorun disabled.
                        run([str(pathlib.Path(a.blender).resolve()), '--background', '--factory-startup', '--disable-autoexec', '--python', str(folder/'runner.py'), '--', str(folder)], cwd=folder, env={**os.environ,'BLENDER_EDGE_LIMIT':str(job.get('edgeLimit',60000))}, stdout=log, stderr=subprocess.STDOUT, timeout=a.timeout)
                    status = 'success'
                except (subprocess.CalledProcessError, subprocess.TimeoutExpired) as e:
                    status = 'failed'; print('Blender failed/timed out:', e)
                (folder/'agent-result.json').write_text(json.dumps({'id':job['id'],'sha256':job['sha256'],'status':status}, indent=2))
                # Explicit allowlist; never publish arbitrary workspace contents or symlinks.
                allowed = ['model.glb','scene.blend','preview.png','report.json','agent-result.json','blender.log']
                files = [folder/n for n in allowed if (folder/n).is_file() and not (folder/n).is_symlink()]
                print('Output files:'); total=0
                for f in files: total += f.stat().st_size; print(' ', f.name, f.stat().st_size, 'bytes')
                if total > 100*1024*1024: print('Over 100 MB: upload disabled'); state[identity]='local-only';save();continue
                print('Inspect files/log first. They may contain private data. Upload publishes them to repository releases.')
                if input('Type UPLOAD to publish these files, anything else to keep local: ').strip() == 'UPLOAD':
                    archive = folder/'result.zip'
                    with zipfile.ZipFile(archive,'w',zipfile.ZIP_DEFLATED) as z:
                        for f in files: z.write(f, f.name)
                    tag = 'blender-job-' + job['id']
                    # Do not overwrite any existing release.
                    run(['gh','release','create',tag,str(archive),'--repo',a.repo,'--target',a.branch,'--title','Blender result '+job['id'],'--notes','User-approved Blender job output; see report.json and agent-result.json in result.zip.'])
                    state[identity] = 'uploaded'
                else: state[identity] = 'local-only'
                save()
        except (OSError, ValueError, KeyError, subprocess.CalledProcessError) as e:
            print('Agent error:', e, file=sys.stderr)
            if not a.watch: return 1
        if not a.watch: return 0
        time.sleep(a.interval)

if __name__ == '__main__':
    try: sys.exit(main())
    except KeyboardInterrupt: print('\nStopped.'); sys.exit(130)
