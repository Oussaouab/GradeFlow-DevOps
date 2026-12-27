// Initialisation à usage unique dans le contrôleur Jenkins dédié de GradeFlow.
import jenkins.model.Jenkins
import hudson.model.Cause
import hudson.model.CauseAction
import hudson.model.ParametersAction
import hudson.model.StringParameterValue
import hudson.plugins.git.*
import org.jenkinsci.plugins.workflow.job.WorkflowJob
import org.jenkinsci.plugins.workflow.cps.CpsScmFlowDefinition

def request = new File('/run/gradeflow/demo-action')
if (!request.isFile()) return
def action = request.text.trim()
assert request.delete()
assert action in ['prepare', 'run', 'resume']
def j = Jenkins.get()
assert j.isUseSecurity()
def folder = j.getItem('GradeFlow')
def stable = folder.getItem('GradeFlow-CI-CD')
def name = 'GradeFlow-Demo-Faulty'
def demo = folder.getItem(name)
assert !stable.isBuilding() && !stable.isInQueue()
if (action == 'resume') {
    assert demo == null || (!demo.isBuilding() && !demo.isInQueue())
    stable.setDisabled(false)
    stable.save()
} else {
    if (!demo) demo = folder.createProject(WorkflowJob, name)
    assert !demo.isBuilding() && !demo.isInQueue()
    def remote = new UserRemoteConfig('git@github.com:Oussaouab/GradeFlow-DevOps.git', 'origin',
        '+refs/heads/demo/faulty:refs/remotes/origin/demo/faulty', 'gradeflow-github')
    def scm = new GitSCM([remote], [new BranchSpec('*/demo/faulty')], false, [], null, null, [])
    def definition = new CpsScmFlowDefinition(scm, 'Jenkinsfile.demo')
    definition.setLightweight(false)
    demo.setDefinition(definition)
    assert demo.getTriggers().isEmpty()
    demo.save()
    if (action == 'run') {
        stable.setDisabled(true)
        stable.save()
        def params = new ParametersAction([new StringParameterValue('MODE', 'university')])
        def manual = new CauseAction(new Cause.RemoteCause('127.0.0.1', 'Déclenchement manuel de démonstration GradeFlow'))
        assert demo.scheduleBuild2(5, manual, params) != null
    }
}
println("GRADEFLOW_DEMO_OK action=${action}")
