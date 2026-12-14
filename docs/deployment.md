# Assignment 2 deployment

Assignment 2 runs on the same ec2 instance as Assingment 1 but in its own folder and port. When pushing to `main`, GitHub Actions runs the lints and tests, then copies the code onto the server and restarts the app. We left Assignment 1 folder intact for reference and as a control in case we can't get it running again.

## Folder layout

| | Assignment 1 (don't touch) | Assignment 2 |
| --- | --- | --- |
| Folder | `~/car-rental-booking-system` | `~/assignment2/app` |
| Runner | none | `~/assignment2/actions-runner` |
| Port | 5001 | 5002 |
| pm2 name | `sunshine-cars` | `sunshine-cars-a2` |
| Database | existing A1 database | `crbs_a2` on the same Atlas cluster |

## Pre-requisites

1. Ensure that we are still running Node 20.
2. Run `sudo npm install -g pm2`, then `pm2 status`. It should still show `sunshine-cars`.
3. Ensure `rsync` and `curl` are still working (installed).
  - To reinstall: `sudo apt install -y rsync curl`
4. You may need to upgrade to t3.micro - we'll see.

```bash
sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile
sudo mkswap /swapfile && sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
free -h
```

5. We put the `a1-final` tag to show the last Assignment 1 commit.

```bash
cd ~/car-rental-booking-system
git fetch --tags
git checkout a1-final
```

The running `sunshine-cars` process isn't affected, so no restart is needed.

6. Create new `.env` file.
7. Install the new runner and wait until GitHub shows it as Idle.

Port 5002 only needs to be open in the security group if I want to check it from a browser. The health check uses `127.0.0.1` on the box, so the first deploy can go green before I add that rule. To check it publicly, add an inbound rule for Custom TCP, port `5002`. The Assignment 1 security group is the one named in the README (`sg-09db074a975e0828f`). Do not open port 22 or 27017 to the world.

## Environment file

Create `~/assignment2/app/backend/.env` on the server only.

Keys (names only):

- `MONGO_URI`: Use existing
- `JWT_SECRET`: Generate one with `openssl rand -base64 32`
- `PORT`: `5002`

8. Set up folder permissions for owner to read / write on the env file

```bash
mkdir -p ~/assignment2/app/backend
nano ~/assignment2/app/backend/.env
chmod 600 ~/assignment2/app/backend/.env
```

## Install the runner

1. In the repo go to `Settings -> Actions -> Runners -> New self-hosted runner`.
2. Pick `Linux` and the architecture of the instance `(x64 for t2/t3, ARM64 for t4g)`. Use the download URL and token from that page.
3. On the ec2:

```bash
mkdir -p ~/assignment2/actions-runner && cd ~/assignment2/actions-runner
curl -o actions-runner.tar.gz -L <download URL from the GitHub page>
tar xzf actions-runner.tar.gz
./config.sh --url https://github.com/elray72/car-rental-booking-system \
  --token <token from the GitHub page> \
  --name crbs-a2-ec2-1 --labels crbs-a2-1 --work _work
```

Accept the default runner group. Then run it as a service so it stays up after I log out:

```bash
sudo ./svc.sh install ubuntu
sudo ./svc.sh start
sudo ./svc.sh status
```

The `status` should say active (running), and on GitHub the runner should show **Idle** with the label `crbs-a2-1`.

## Verify

After a deployment, run:

```bash
pm2 status
curl -s http://127.0.0.1:5002/api/health
```

Both `sunshine-cars` and `sunshine-cars-a2` should be online, and the health response should look like this:

```json
{"status":"ok","database":"connected","uptime":1.2}
```
