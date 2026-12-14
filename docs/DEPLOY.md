# Assignment 2 deployment

Assignment 2 runs on the same EC2 instance as Assignment 1, in its own folder, on its own port. A push to `main` runs the existing tests, then GitHub Actions copies the code onto the box and restarts the app. Assignment 1 is left running.

The Assignment 1 steps (manual `git pull`, port 5001, pm2 name `sunshine-cars`) stay in the README: [Deployment - via MacOS](../README.md#deployment---via-macos).

Do not merge the deploy workflow until the self-hosted runner shows **Idle**. If the runner is offline, the deploy job waits in the queue.

## Folder layout

| | Assignment 1 (do not touch) | Assignment 2 |
| --- | --- | --- |
| Folder | `~/car-rental-booking-system` | `~/assignment2/app` |
| Runner | none | `~/assignment2/actions-runner` |
| Port | 5001 | 5002 |
| pm2 name | `sunshine-cars` | `sunshine-cars-a2` |
| Database | existing Assignment 1 database | `crbs_a2` on the same Atlas cluster |

The workflow uses the absolute path `/home/ubuntu/assignment2/app` (that is `~/assignment2/app` for the `ubuntu` user). It copies the repo with `rsync` and excludes `backend/.env`, so the next deploy does not delete or replace the secrets file. It does not use the runner's `_work` folder as the app folder, because a checkout cleans untracked files there.

## What the workflow does

File: `.github/workflows/ci.yml`.

- A push to `main` runs **Build and test** (the existing job), then **Deploy A2 to EC2**.
- A pull request runs **Build and test** only. The deploy job does not run on `pull_request`.
- A manual **Run workflow** from `main` also deploys. The same button on another branch does not.
- `concurrency` group `a2-deploy-crbs-a2-1` makes deploys to this runner line up. A new deploy waits. It does not start while the previous one is still copying or building.

The deploy job needs a runner with both labels `self-hosted` and `crbs-a2-1`. The app is started from the committed `ecosystem.config.js` (`NODE_ENV=production`, `PORT=5002`). The job then calls `http://127.0.0.1:5002/api/health` and fails if that check does not succeed. A 200 response means Mongo is connected. A bad `MONGO_URI` makes the process exit, the check fails, and the job goes red.

`frontend/build` is not committed. The job builds it on the server. Leave `frontend/.env.production` as an empty `REACT_APP_API_URL`, so the built app calls the same host that served the page.

## Before the first deploy

On the EC2 box, as `ubuntu`:

1. **Node 20 on the default PATH.** Assignment 1 installed it with NodeSource (`setup_20.x`), which puts `node` in `/usr/bin`. Check `node -v` (expect v20). Do not rely on nvm. The runner service does not load an nvm shell, and the job will fail with `node: command not found`.
2. **pm2 for the same user as Assignment 1.** `sudo npm install -g pm2`, then `pm2 status` should still show `sunshine-cars`. The deploy job runs `pm2` from the service, so `pm2` has to be on the system PATH (`/usr/bin` or `/usr/local/bin`), not only in an ssh session.
3. **rsync and curl.** The copy step needs `rsync`. The health check needs `curl`. Install if they are missing: `sudo apt install -y rsync curl`.
4. **Swap, if the instance is small.** A t2.micro or t3.micro has about 1 GB of RAM. The React build can be killed (exit 137) without swap. Once is enough:

```bash
sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile
sudo mkswap /swapfile && sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
free -h
```

5. **Pin Assignment 1** so `git pull` in that folder cannot switch it to Assignment 2. Tag `a1-final` points at the Assignment 1 commit. On the EC2:

```bash
cd ~/car-rental-booking-system
git fetch --tags
git checkout a1-final
```

The running `sunshine-cars` process stays as it is. No restart.

6. **Create the env file before the first deploy** (next section).
7. **Install the runner** (section below) and wait until GitHub shows it as Idle.

Opening port 5002 in the security group is for a browser. The health check uses `127.0.0.1` on the box, so the first deploy can go green before that rule exists. For a public check, add an inbound rule: Custom TCP, port `5002`. The Assignment 1 group is the one named in the README (`sg-09db074a975e0828f`). Do not open port 22 or 27017 to the world.

## Environment file

Create `~/assignment2/app/backend/.env` on the server only. Do not commit it.

Keys (names only):

- `MONGO_URI` - Atlas connection string. Same cluster as Assignment 1, database name `crbs_a2`, so the two apps do not share data. Atlas creates the database on first write.
- `JWT_SECRET` - a new random string for Assignment 2. Generate with `openssl rand -base64 32` (see [docs/config.md](config.md)). Do not reuse the Assignment 1 secret.
- `PORT` - `5002`. pm2 also sets `PORT` to 5002. dotenv does not override a variable that is already set, so the pm2 value is the one the server uses.

```bash
mkdir -p ~/assignment2/app/backend
nano ~/assignment2/app/backend/.env
chmod 600 ~/assignment2/app/backend/.env
```

`ls -la ~/assignment2/app/backend/.env` should show `-rw-------`.

## Install the runner

GitHub adds the label `self-hosted` to every self-hosted runner. You only add `crbs-a2-1`.

1. Repo **Settings -> Actions -> Runners -> New self-hosted runner**. Choose Linux and the architecture of the instance (x64 for t2/t3, ARM64 for t4g). Use the download URL and the token shown on that page. The token expires after about an hour.
2. On the EC2:

```bash
mkdir -p ~/assignment2/actions-runner && cd ~/assignment2/actions-runner
curl -o actions-runner.tar.gz -L <download URL from the GitHub page>
tar xzf actions-runner.tar.gz
./config.sh --url https://github.com/elray72/car-rental-booking-system \
  --token <token from the GitHub page> \
  --name crbs-a2-ec2-1 --labels crbs-a2-1 --work _work
```

Accept the default runner group. Then run it as a service so it stays up after logout:

```bash
sudo ./svc.sh install ubuntu
sudo ./svc.sh start
sudo ./svc.sh status
```

`status` should say active (running). On GitHub the runner should show **Idle** with the label `crbs-a2-1`.

If this repository is public: **Settings -> Actions -> General -> Fork pull request workflows from outside collaborators -> Require approval for all outside collaborators**. A self-hosted runner executes the workflow on your EC2. The deploy job already refuses `pull_request` events. This setting stops a stranger's pull request from running other steps on the box.

## Verify

After a deploy (Actions tab: **Build and test** green, then **Deploy A2 to EC2** green):

```bash
pm2 status
curl -s http://127.0.0.1:5002/api/health
```

Expect both `sunshine-cars` and `sunshine-cars-a2` online, and a health body like:

```json
{"status":"ok","database":"connected","uptime":1.2}
```

If the process is online but the database is not connected, or the restart count keeps climbing: `pm2 logs sunshine-cars-a2 --lines 50`. That is usually the URI, Atlas network access, or port 5002 already in use.

Then open `http://<EC2 public IP>:5002/` and, to confirm Assignment 1 is still up, `http://<EC2 public IP>:5001/`.

## After a reboot

Assignment 1's README runs `pm2 save` but not `pm2 startup`, so a reboot would stop both apps. Once:

```bash
pm2 startup systemd
```

Run the `sudo env PATH=...` line it prints, then `pm2 save`.
