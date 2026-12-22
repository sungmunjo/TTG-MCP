// TTG-MCP 배포 파이프라인
// docker-compose.yml 과 nginx 설정은 TTG-service 저장소의 deploy/ 에서 관리한다
// main 에 push → GitHub webhook → 이미지 빌드 → ECR push → 서비스 서버에서 docker compose 로 교체
//
// 처음 배포하는 순서는 docs/deploy.md 참고. Jenkins 쪽 준비물은 TTG-service, TTG-UI 와 같다
//  - Credentials: app-server-ssh (서비스 서버 접속용 SSH 키, 사용자 ubuntu)
//  - Manage Jenkins > System > Global properties 의 환경변수: AWS_REGION, ECR_REGISTRY, APP_HOST
pipeline {
    agent any

    triggers {
        githubPush()
    }

    options {
        disableConcurrentBuilds()
        buildDiscarder(logRotator(numToKeepStr: '20'))
    }

    environment {
        IMAGE = "${env.ECR_REGISTRY}/ttg-mcp"
        DEPLOY_DIR = '/opt/ttg'
    }

    stages {
        stage('Build image') {
            steps {
                script {
                    env.TAG = sh(script: 'git rev-parse --short HEAD', returnStdout: true).trim()
                }
                sh 'docker build -t $IMAGE:$TAG -t $IMAGE:latest .'
            }
        }

        stage('Push to ECR') {
            steps {
                sh '''
                    aws ecr get-login-password --region $AWS_REGION \
                      | docker login --username AWS --password-stdin $ECR_REGISTRY
                    docker push $IMAGE:$TAG
                    docker push $IMAGE:latest
                '''
            }
        }

        stage('Deploy') {
            steps {
                sshagent(credentials: ['app-server-ssh']) {
                    sh '''
                        SSH="ssh -o StrictHostKeyChecking=accept-new ubuntu@$APP_HOST"
                        # 첫 배포: 서버의 compose 에 mcp 가 아직 없으면 이미지만 올리고 끝낸다.
                        if ! $SSH "grep -q '^  mcp:' $DEPLOY_DIR/docker-compose.yml"; then
                            echo "compose 에 mcp 가 아직 없음: TTG-service 를 배포하면 이 이미지(latest)가 함께 뜬다"
                            exit 0
                        fi
                        # .env 에 MCP_TAG 줄이 없으면 sed 가 조용히 지나가므로 먼저 확인한다
                        $SSH "cd $DEPLOY_DIR \
                          && grep -q '^MCP_TAG=' .env \
                          && sed -i 's/^MCP_TAG=.*/MCP_TAG=$TAG/' .env \
                          && aws ecr get-login-password --region $AWS_REGION | docker login --username AWS --password-stdin $ECR_REGISTRY \
                          && docker compose pull mcp \
                          && docker compose up -d --wait --wait-timeout 60 mcp \
                          && docker image prune -f"
                    '''
                }
            }
        }
    }

    post {
        always {
            sh 'docker image prune -f || true'
        }
    }
}
