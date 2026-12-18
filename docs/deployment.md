# Deployment

The app is deployed in two ways:

|                             | Url                                                                 | Status                                                     |
| --------------------------- | ------------------------------------------------------------------- | ---------------------------------------------------------- |
| AWS Amplify Hosting         | https://main.d32eujhaxx21xm.amplifyapp.com/                         | Main deployment                                            |
| AWS EC2 with GitHub Actions | http://52.65.216.208:5001/ (Assignment 2), port 5002 (Assignment 1) | Secondary, see [EC2 deployment](#ec2-deployment-secondary) |

## Amplify deployment

1. Open the AWS console and go to **AWS Amplify** in ap-southeast-2.
2. Click `Create new app`, choose `GitHub` and select the `elray72/car-rental-booking-system` repo and the `main` branch.
3. Tick `My app is a monorepo` and set the app root to `frontend`.
4. Add the environment variables under `Hosting -> Environment variables` for all branches:

| Name         | Value               |
| ------------ | ------------------- |
| `MONGO_URI`  | <MONGO_DB_CONN_STR> |
| `JWT_SECRET` | <JWT_SECRETY>       |

5. In MongoDB Atlas, go to `Network Access` and allow `0.0.0.0/0`. Amplify has no fixed IP, so this is needed for the database to connection.
6. Click `Save and deploy`.

### CI/CD

- Every push to `main` starts an Amplify build automatically.
- When the build passes, the new version is deployed.
- You can monitor the deploy status via the `Hosting -> Deployments` section in the Amplify portal.

### Verify

1. Open https://main.d32eujhaxx21xm.amplifyapp.com/ and the home page should load.
2. Open https://main.d32eujhaxx21xm.amplifyapp.com/api/health. It should look like this:

```json
{ "status": "ok", "database": "connected", "uptime": 12.3 }
```

3. Open https://main.d32eujhaxx21xm.amplifyapp.com/ and it should work as expected.

### Troubleshooting

| Problem                                                     | Cause and fix                                                                                                           |
| ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Build fails at `test -n "$MONGO_URI"`                       | `MONGO_URI` is not set for the branch, or was added under Secrets. Add it under `Environment variables`, then redeploy. |
| Build looks for `frontend/frontend/package.json`            | Casued by monorepo mismatch. The app root must be `frontend` in the Amplify app settings and in `amplify.yml`.          |
| 500 on every page                                           | The server crashed on startup. Check `/api/health` and the environment variables.                                       |
| `/api/health` shows `uriSet: false`                         | `MONGO_URI` did not reach the server. Check the variable name and branch, then redeploy.                                |
| `/api/health` shows `database: not connected` with an error | Check the connection string (password, special characters encoded, database name) and that Atlas allows `0.0.0.0/0`.    |

---

## EC2 deployment (secondary)

The EC2 setup below is kept as the alternative to Amplify. The Elastic IP is `52.65.216.208`.

Assignment 2 runs on the same ec2 instance as Assingment 1 but in its own folder and port. When pushing to `main`, GitHub Actions runs the lints and tests, then copies the code onto the server and restarts the app. We left Assignment 1 folder intact for reference and as a control in case we can't get it running again.

### Folder layout

|          | Assignment 1                  | Assignment 2                   |
| -------- | ----------------------------- | ------------------------------ |
| Folder   | `~/car-rental-booking-system` | `~/assignment2/app`            |
| Runner   | none                          | `~/assignment2/actions-runner` |
| Port     | 5002                          | 5001                           |
| pm2 name | `sunshine-cars`               | `sunshine-cars-a2`             |
| Database | `car-rental`                  | Same as Assignment 1           |

### Pre-requisites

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

### Environment file

Create `~/assignment2/app/backend/.env` on the server only.

Keys (names only):

- `MONGO_URI`: Use existing
- `JWT_SECRET`: Generate one with `openssl rand -base64 32`
- `PORT`: `5001`

8. Set up folder permissions for owner to read / write on the env file

```bash
mkdir -p ~/assignment2/app/backend
nano ~/assignment2/app/backend/.env
chmod 600 ~/assignment2/app/backend/.env
```

### Install the runner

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

### Verify

After a deployment, run:

```bash
pm2 status
curl -s http://127.0.0.1:5001/api/health
```

Both `sunshine-cars` and `sunshine-cars-a2` should be online, and the health response should look like this:

```json
{ "status": "ok", "database": "connected", "uptime": 1.2 }
```
