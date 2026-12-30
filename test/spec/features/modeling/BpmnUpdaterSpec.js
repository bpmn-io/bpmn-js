import { expect } from 'chai';
import sinon from 'sinon';
import {
  bootstrapModeler,
  getBpmnJS,
  inject
} from 'test/TestHelper';

import { getDi } from 'lib/util/ModelUtil';

import { pick } from 'min-dash';

import coreModule from 'lib/core';
import modelingModule from 'lib/features/modeling';

var testModules = [ coreModule, modelingModule ];


describe('features - bpmn-updater', function() {

  describe('connection di', function() {

    var diagramXML = require('./BpmnUpdater.bpmn');

    beforeEach(bootstrapModeler(diagramXML, {
      modules: testModules
    }));


    it('should update after deleting intermediate element', inject(
      function(modeling, elementRegistry) {

        // given
        // sequence flow with existing sourceElement and targetElement di information
        var task = elementRegistry.get('Task_1'),
            sequenceFlowDi = getDi(elementRegistry.get('SequenceFlow_1')),
            startEventDi = getDi(elementRegistry.get('StartEvent_1')),
            endEventDi = getDi(elementRegistry.get('EndEvent_1'));

        // when
        modeling.removeElements([ task ]);

        // then
        expect(sequenceFlowDi.sourceElement).to.equal(startEventDi);
        expect(sequenceFlowDi.targetElement).to.equal(endEventDi);
      }
    ));


    it('should update on drop on flow', inject(
      function(modeling, elementRegistry, elementFactory) {

        // given
        // sequence flow with existing sourceElement and targetElement di information
        var sequenceFlow = elementRegistry.get('SequenceFlow_3'),
            startEventDi = getDi(elementRegistry.get('StartEvent_2')),
            sequenceFlowDi = getDi(sequenceFlow);

        var intermediateThrowEvent = elementFactory.createShape({
          type: 'bpmn:IntermediateThrowEvent'
        });

        var dropPosition = { x: 320, y: 260 };

        // when
        var event = modeling.createShape(intermediateThrowEvent, dropPosition, sequenceFlow);

        // then
        expect(sequenceFlowDi.sourceElement).to.equal(startEventDi);
        expect(sequenceFlowDi.targetElement).to.equal(getDi(event));
      }
    ));


    it('should not create new di refs', inject(
      function(modeling, elementRegistry, elementFactory) {

        // given
        // sequence flow without any sourceElement and targetElement di information
        var sequenceFlow = elementRegistry.get('SequenceFlow_4'),
            sequenceFlowDi = getDi(sequenceFlow);

        var intermediateThrowEvent = elementFactory.createShape({
          type: 'bpmn:IntermediateThrowEvent'
        });

        var dropPosition = { x: 320, y: 260 };

        // when
        modeling.createShape(intermediateThrowEvent, dropPosition, sequenceFlow);

        // then
        expect(sequenceFlowDi.sourceElement).not.to.exist;
        expect(sequenceFlowDi.targetElement).not.to.exist;
      }
    ));

  });


  describe('connection cropping', function() {

    var diagramXML = require('./BpmnUpdater.bpmn');

    beforeEach(bootstrapModeler(diagramXML, {
      modules: testModules
    }));

    afterEach(sinon.restore);


    it('should crop connection only once per reconnect', inject(
      function(modeling, elementRegistry, connectionDocking) {

        // given
        var sequenceFlow = elementRegistry.get('SequenceFlow_1'),
            target = elementRegistry.get('EndEvent_2'),
            cropSpy = sinon.spy(connectionDocking, 'getCroppedWaypoints');

        // when
        modeling.reconnectEnd(sequenceFlow, target, { x: 418, y: 260 });

        // then
        expect(cropSpy).to.have.been.calledOnce;
        expect(cropSpy).to.have.been.calledWith(sequenceFlow);
      }
    ));


    it('should not crop connection after pasting', inject(
      function(canvas, copyPaste, elementRegistry, connectionDocking) {

        // given
        var sequenceFlow = elementRegistry.get('SequenceFlow_5'),
            target = elementRegistry.get('Task_2'),
            cropSpy = sinon.spy(connectionDocking, 'getCroppedWaypoints');

        copyPaste.copy([
          target,
          sequenceFlow
        ]);

        // when
        copyPaste.paste({
          element: canvas.getRootElement(),
          point: {
            x: 500,
            y: 500
          }
        });

        // then
        expect(cropSpy).not.to.have.been.calledOnce;
      }
    ));

  });


  describe('incomplete DI', function() {

    var diagramXML = require('./BpmnUpdater.incompleteDi.bpmn');

    beforeEach(bootstrapModeler(diagramXML, {
      modules: testModules
    }));


    it('should add missing label bpmndi:Bounds', inject(
      function(modeling, elementRegistry) {

        // given
        var event = elementRegistry.get('StartEvent'),
            label = event.label,
            di = getDi(event);

        // when
        modeling.moveElements([ label ], { x: 20, y: 20 });

        var labelBounds = di.label.bounds;

        // then
        expect(labelBounds).to.exist;

        expect(labelBounds).to.include.keys(
          'x', 'y',
          'width', 'height'
        );
      }
    ));


    it('should add missing bpmndi:BPMNLabel', inject(
      function(modeling, elementRegistry) {

        // given
        var event = elementRegistry.get('StartEvent_2'),
            label = event.label,
            di = getDi(event);

        // when
        modeling.moveElements([ label ], { x: 20, y: 20 });

        var diLabel = di.label;

        // then
        expect(diLabel).to.exist;

        expect(diLabel.bounds).to.exist;
      }
    ));

  });


  describe('lanes without participant', function() {

    var diagramXML = require('./BpmnUpdater.lanesWithoutParticipant.bpmn');

    beforeEach(bootstrapModeler(diagramXML, {
      modules: testModules
    }));


    it('should move lane', inject(function(modeling, elementRegistry) {

      // given
      var lane = elementRegistry.get('Lane_1'),
          laneBo = lane.businessObject,
          laneSet = laneBo.$parent;

      // when
      modeling.moveElements([ lane ], { x: -50, y: -50 });

      // then
      expect(laneBo.$parent).to.equal(laneSet);
      expect(laneSet.lanes).to.include(laneBo);

      expect(getDi(lane).bounds).to.include({ x: 50, y: 250 });
    }));


    it('should move all elements', inject(function(modeling, elementRegistry, canvas) {

      // given
      var root = canvas.getRootElement(),
          lane = elementRegistry.get('Lane_1'),
          laneBo = lane.businessObject,
          laneSet = laneBo.$parent,
          taskBo = elementRegistry.get('Task_2').businessObject,
          process = taskBo.$parent,
          sequenceFlow = elementRegistry.get('SequenceFlow_1'),
          sequenceFlowBo = sequenceFlow.businessObject;

      // when
      modeling.moveElements(root.children, { x: -100, y: -100 }, root);

      // then
      expect(laneBo.$parent).to.equal(laneSet);
      expect(laneSet.lanes).to.include(laneBo);

      expect(taskBo.$parent).to.equal(process);
      expect(process.flowElements).to.include(taskBo);

      expect(sequenceFlowBo.$parent).to.equal(process);
      expect(process.flowElements).to.include(sequenceFlowBo);
      expect(getDi(sequenceFlow).waypoint[0]).to.include({ x: 200, y: 275 });
    }));


    describe('delete', function() {

      [ 'Task_3', 'SequenceFlow_1', 'Lane_1' ].forEach(function(id) {

        it('should delete <' + id + '>', inject(function(modeling, elementRegistry) {

          // given
          var element = elementRegistry.get(id),
              businessObject = element.businessObject,
              di = getDi(element);

          // when
          modeling.removeElements([ element ]);

          // then
          expect(businessObject.$parent).not.to.exist;
          expect(di.$parent).not.to.exist;

          return expectExported(id, false);
        }));


        it('should undo delete of <' + id + '>', inject(
          function(modeling, elementRegistry, commandStack) {

            // given
            var element = elementRegistry.get(id),
                businessObject = element.businessObject,
                parent = businessObject.$parent,
                di = getDi(element),
                plane = di.$parent;

            modeling.removeElements([ element ]);

            // when
            commandStack.undo();

            // then
            expect(businessObject.$parent).to.equal(parent);
            expect(parent.get(containment(businessObject))).to.include(businessObject);

            expect(di.$parent).to.equal(plane);
            expect(plane.planeElement).to.include(di);

            return expectExported(id, true);
          }
        ));


        it('should redo delete of <' + id + '>', inject(
          function(modeling, elementRegistry, commandStack) {

            // given
            var element = elementRegistry.get(id),
                businessObject = element.businessObject,
                di = getDi(element);

            modeling.removeElements([ element ]);
            commandStack.undo();

            // when
            commandStack.redo();

            // then
            expect(businessObject.$parent).not.to.exist;
            expect(di.$parent).not.to.exist;

            return expectExported(id, false);
          }
        ));

      });

    });


    function containment(businessObject) {
      return businessObject.$instanceOf('bpmn:Lane') ? 'lanes' : 'flowElements';
    }

    function expectExported(id, exported) {
      return getBpmnJS().saveXML().then(function(result) {
        var xml = result.xml;

        expect(xml.includes('id="' + id + '"'), 'semantic element').to.equal(exported);
        expect(xml.includes('bpmnElement="' + id + '"'), 'DI element').to.equal(exported);
      });
    }

  });


  describe('update embedded label bounds', function() {

    var diagramXML = require('./BpmnUpdater.bpmn');

    beforeEach(bootstrapModeler(diagramXML, {
      modules: testModules
    }));

    var bounds,
        di;

    beforeEach(inject(function(elementRegistry, modeling) {

      // given
      var task = elementRegistry.get('Task_3');

      di = getDi(task);

      bounds = pick(di.get('label').get('bounds'), [ 'x', 'y', 'width', 'height' ]);

      // when
      modeling.moveShape(task, {
        x: 100,
        y: 100
      });
    }));


    it('<do>', function() {

      // then
      expect(di.get('label').get('bounds')).to.include({
        x: bounds.x + 100,
        y: bounds.y + 100,
        width: bounds.width,
        height: bounds.height
      });
    });


    it('<undo>', inject(function(commandStack) {

      // when
      commandStack.undo();

      // then
      expect(di.get('label').get('bounds')).to.include({
        x: bounds.x,
        y: bounds.y,
        width: bounds.width,
        height: bounds.height
      });
    }));


    it('<redo>', inject(function(commandStack) {

      // when
      commandStack.undo();
      commandStack.redo();

      // then
      expect(di.get('label').get('bounds')).to.include({
        x: bounds.x + 100,
        y: bounds.y + 100,
        width: bounds.width,
        height: bounds.height
      });
    }));

  });


  describe('BPMNLabel', function() {

    describe('embedded', function() {

      it('should set BPMNLabel on task', inject(function(modeling, elementRegistry) {

        // given
        var task = elementRegistry.get('Task_1');

        // when
        modeling.updateLabel(task, 'foo');

        // then
        expect(task.businessObject.name).to.equal('foo');
        expect(getDi(task).label).to.exist;
      }));


      it('should unset BPMNLabel on task', inject(function(modeling, elementRegistry) {

        // given
        var task = elementRegistry.get('Task_3');

        // when
        modeling.updateLabel(task, '');

        // then
        expect(task.businessObject.name).to.equal('');
        expect(getDi(task)).not.to.have.property('label');
      }));

    });


    describe('external', function() {

      var event,
          diLabel;

      beforeEach(inject(function(modeling, elementRegistry) {

        // given
        event = elementRegistry.get('StartEvent_2');

        modeling.updateLabel(event, 'foo');

        diLabel = getDi(event).get('label');
      }));


      it('should unset BPMNLabel on label removal', inject(function(modeling) {

        // when
        modeling.removeElements([ event.label ]);

        // then
        expect(getDi(event)).not.to.have.property('label');
      }));


      it('should unset BPMNLabel on name removal', inject(function(modeling) {

        // when
        modeling.updateProperties(event, { name: '' });

        // then
        expect(event.label).not.to.exist;
        expect(getDi(event)).not.to.have.property('label');
      }));


      it('<undo>', inject(function(modeling, commandStack) {

        // given
        modeling.removeElements([ event.label ]);

        // when
        commandStack.undo();

        // then
        expect(getDi(event).get('label')).to.equal(diLabel);
      }));


      it('<redo>', inject(function(modeling, commandStack) {

        // given
        modeling.removeElements([ event.label ]);

        // when
        commandStack.undo();
        commandStack.redo();

        // then
        expect(getDi(event)).not.to.have.property('label');
      }));

    });

  });

});
