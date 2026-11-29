import { expect } from 'chai';
import sinon from 'sinon';
import BaseViewer from 'lib/BaseViewer';

import inherits from 'inherits-browser';


const spy = sinon.spy;


describe('BaseViewer', function() {

  it('should instantiate', function() {

    // when
    var instance = new BaseViewer();

    // then
    expect(instance.importXML).to.exist;
    expect(instance.saveXML).to.exist;

    expect(instance instanceof BaseViewer).to.be.true;
  });


  it('should scope theme variables to the container', function() {

    // given
    const instance = new BaseViewer();

    // when
    const container = instance._createContainer({ width: '100%', height: '100%' });

    // then
    expect(container.classList.contains('bio-theme-parent')).to.be.true;
  });


  it('should allow eager module to register listener via bpmnjs.on', function() {

    // given
    const listener = spy();

    function Custom(bpmnjs) {
      bpmnjs.on('custom.event', listener);
    }

    const customModule = {
      __init__: [ 'custom' ],
      custom: [ 'type', Custom ]
    };

    // when
    const viewer = new BaseViewer({ additionalModules: [ customModule ] });

    viewer.get('eventBus').fire('custom.event');

    // then
    expect(listener).to.have.been.calledOnce;
  });


  it('should notify eager module about diagram.init', function() {

    // given
    const listener = spy();

    function Custom(bpmnjs) {
      bpmnjs.on('diagram.init', listener);
    }

    const customModule = {
      __init__: [ 'custom' ],
      custom: [ 'type', Custom ]
    };

    // when
    new BaseViewer({ additionalModules: [ customModule ] });

    // then
    expect(listener).to.have.been.calledOnce;
  });


  describe('#getModule', function() {

    it('should allow override with context', function() {

      // given
      const options = {
        __foo: 1,
        some: {
          other: {
            thing: 'yes'
          }
        }
      };

      function SpecialViewer(options) {
        this.getModules = spy(function(localOptions) {
          expect(localOptions, 'options are passed').to.exist;

          expect(localOptions).to.include(options);

          return BaseViewer.prototype.getModules.call(this, localOptions);
        });

        BaseViewer.call(this, options);
      }

      inherits(SpecialViewer, BaseViewer);

      // when
      var instance = new SpecialViewer(options);

      // then
      expect(instance.getModules).to.have.been.calledOnce;

      expect(instance instanceof SpecialViewer).to.be.true;
      expect(instance instanceof BaseViewer).to.be.true;
    });

  });

});
