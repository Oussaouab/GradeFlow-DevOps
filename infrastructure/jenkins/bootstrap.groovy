// Script d’administration ponctuel réservé à la copie Jenkins de GradeFlow.
import jenkins.model.Jenkins
import jenkins.model.JenkinsLocationConfiguration
import hudson.model.Node
import hudson.model.ParametersAction
import hudson.model.StringParameterValue
import hudson.model.BooleanParameterValue
import hudson.slaves.DumbSlave
import hudson.slaves.JNLPLauncher
import hudson.plugins.git.*
import com.cloudbees.hudson.plugins.folder.Folder
import com.cloudbees.hudson.plugins.folder.properties.FolderCredentialsProvider.FolderCredentialsProperty
import com.cloudbees.plugins.credentials.*
import com.cloudbees.plugins.credentials.domains.Domain
import com.cloudbees.plugins.credentials.impl.UsernamePasswordCredentialsImpl
import com.cloudbees.jenkins.plugins.sshcredentials.impl.BasicSSHUserPrivateKey
import org.jenkinsci.plugins.plaincredentials.impl.FileCredentialsImpl
import org.jenkinsci.plugins.workflow.job.WorkflowJob
import org.jenkinsci.plugins.workflow.cps.CpsScmFlowDefinition

def j = Jenkins.get()
def source = new File('/run/gradeflow')
def action = new File(source, 'action').text.trim()
assert action in ['setup', 'feature', 'negative', 'main', 'poll']
assert j.isUseSecurity()
def folder = j.getItem('GradeFlow') ?: j.createProject(Folder, 'GradeFlow')
if (action == 'setup') {
    j.setNumExecutors(0)
    j.setSlaveAgentPort(-1)
    j.save()
    JenkinsLocationConfiguration.get().setUrl('http://localhost:8080/')
    def prop = folder.properties.get(FolderCredentialsProperty.class)
    if (!prop) {
        prop = new FolderCredentialsProperty([])
        folder.addProperty(prop)
    }
    def scope = CredentialsScope.GLOBAL
    def items = [
        new BasicSSHUserPrivateKey(scope, 'gradeflow-github', 'git',
            new BasicSSHUserPrivateKey.DirectEntryPrivateKeySource(new File(source,'github').text),
            null, 'GradeFlow GitHub read-only'),
        new UsernamePasswordCredentialsImpl(scope, 'gradeflow-registry', 'GradeFlow registry',
            'gradeflow-jenkins', new File(source,'registry-password').text.trim()),
        new FileCredentialsImpl(scope, 'gradeflow-kubernetes', 'SA gradeflow-university',
            'kubeconfig', SecretBytes.fromBytes(new File(source,'kubeconfig').bytes))
    ]
    for (credential in items) {
        def existing = prop.store.getCredentials(Domain.global()).find { it.id == credential.id }
        if (existing) {
            prop.store.updateCredentials(Domain.global(), existing, credential)
        } else {
            prop.store.addCredentials(Domain.global(), credential)
        }
    }
    folder.save()
    if (!j.getNode('gradeflow-amd64')) {
        def agent = new DumbSlave('gradeflow-amd64', '/home/devops2/.local/share/gradeflow-jenkins/agent', new JNLPLauncher())
        agent.setNumExecutors(1)
        agent.setMode(Node.Mode.EXCLUSIVE)
        j.addNode(agent)
    }
    new File(source,'agent-secret').text = j.getComputer('gradeflow-amd64').getJnlpMac()
}
def job = folder.getItem('GradeFlow-CI-CD') ?: folder.createProject(WorkflowJob, 'GradeFlow-CI-CD')
def branch = (action in ['main','poll']) ? 'main' : 'feature/jenkins-cicd'
def remote = new UserRemoteConfig('git@github.com:Oussaouab/GradeFlow-DevOps.git', 'origin',
    "+refs/heads/${branch}:refs/remotes/origin/${branch}", 'gradeflow-github')
def scm = new GitSCM([remote], [new BranchSpec("*/${branch}")], false, [], null, null, [])
def definition = new CpsScmFlowDefinition(scm, 'Jenkinsfile')
definition.setLightweight(false)
job.setDefinition(definition)
job.save()
if (action in ['feature','negative','main']) {
    def values = new ParametersAction([new StringParameterValue('MODE','university'),
        new BooleanParameterValue('NEGATIVE_TEST',action == 'negative')])
    assert job.scheduleBuild2(5, values) != null
}
println("GRADEFLOW_READY action=${action} branch=${branch}")
